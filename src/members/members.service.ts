import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateMemberDto } from './dto/create-member.dto';
import { UpdateMemberDto } from './dto/update-member.dto';
import { Member } from './entities/member.entity';
import { Band } from '../bands/entities/band.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, UpdateResult } from 'typeorm';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { buildPaginationParams } from '../common/pagination';
import { idempotentSoftDelete } from '../common/soft-delete';
import { findRelatedOrFail } from '../common/relations';
import { definedOnly } from '../common/optimistic-update';

/**
 * Calendar day (YYYY-MM-DD) of a date column value or a date string from a
 * request. The pg driver returns `date` columns as local-midnight Dates.
 */
function toDay(value: Date | string | null | undefined): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (value instanceof Date) {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
  }
  return value.slice(0, 10);
}

function assertDatesInOrder(
  joinDate: Date | string | null | undefined,
  leaveDate: Date | string | null | undefined,
): void {
  const join = toDay(joinDate);
  const leave = toDay(leaveDate);
  if (join && leave && leave < join) {
    throw new BadRequestException('leaveDate must not be before joinDate');
  }
}

@Injectable()
export class MembersService {
  constructor(
    @InjectRepository(Member)
    private readonly membersRepository: Repository<Member>,
  ) {}

  async create(createMemberDto: CreateMemberDto): Promise<Member> {
    const { bandId, ...fields } = createMemberDto;
    assertDatesInOrder(fields.joinDate, fields.leaveDate);
    return this.membersRepository.manager.transaction(async (manager) => {
      const band = await findRelatedOrFail(manager, Band, bandId, 'Band', {
        lock: true,
      });
      const members = manager.getRepository(Member);
      const member = members.create({ ...fields, band } as any);
      return members.save(member as unknown as Member);
    });
  }

  async findAll(pagination?: PaginationQueryDto): Promise<Member[]> {
    const { skip, take } = buildPaginationParams(pagination);

    return this.membersRepository.find({
      skip,
      take,
      order: { createdAt: 'ASC', id: 'ASC' },
      relations: { band: true },
    });
  }

  async findOne(id: number): Promise<Member> {
    const member = await this.membersRepository.findOne({
      where: { id },
      relations: { band: { country: true } },
    });
    if (!member) {
      throw new NotFoundException('Member not found');
    }
    return member;
  }

  async update(id: number, updateMemberDto: UpdateMemberDto): Promise<Member> {
    const { bandId, ...fields } = updateMemberDto;
    const changes: Record<string, unknown> = definedOnly(fields);
    await this.membersRepository.manager.transaction(async (manager) => {
      if (bandId !== undefined) {
        changes.band = await findRelatedOrFail(manager, Band, bandId, 'Band', {
          lock: true,
        });
      }

      const members = manager.getRepository(Member);
      // Locked, so the dates checked are still the stored ones on update
      const existing = await members.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!existing) {
        throw new NotFoundException('Member not found');
      }
      // Check the dates the member will have after the update
      assertDatesInOrder(
        fields.joinDate !== undefined ? fields.joinDate : existing.joinDate,
        fields.leaveDate !== undefined ? fields.leaveDate : existing.leaveDate,
      );

      if (Object.keys(changes).length > 0) {
        await members.update(id, changes as any);
      }
    });
    return this.findOne(id);
  }

  async remove(id: number): Promise<UpdateResult> {
    return idempotentSoftDelete(this.membersRepository, id);
  }
}
