import { Injectable, NotFoundException } from '@nestjs/common';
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

@Injectable()
export class MembersService {
  constructor(
    @InjectRepository(Member)
    private readonly membersRepository: Repository<Member>,
  ) {}

  async create(createMemberDto: CreateMemberDto): Promise<Member> {
    const { bandId, ...fields } = createMemberDto;
    const band = await findRelatedOrFail(
      this.membersRepository.manager,
      Band,
      bandId,
      'Band',
    );
    const member = this.membersRepository.create({ ...fields, band } as any);
    return this.membersRepository.save(member as unknown as Member);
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
    // 404 before writing anything
    await this.findOne(id);

    const { bandId, ...fields } = updateMemberDto;
    const changes: Record<string, unknown> = definedOnly(fields);
    if (bandId !== undefined) {
      changes.band = await findRelatedOrFail(
        this.membersRepository.manager,
        Band,
        bandId,
        'Band',
      );
    }

    if (Object.keys(changes).length > 0) {
      await this.membersRepository.update(id, changes as any);
    }
    return this.findOne(id);
  }

  async remove(id: number): Promise<UpdateResult> {
    return idempotentSoftDelete(this.membersRepository, id);
  }
}
