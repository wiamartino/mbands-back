import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateEventDto } from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { Event } from './entities/event.entity';
import { Band } from '../bands/entities/band.entity';
import { Country } from '../countries/entities/country.entity';
import { assertCountryAcceptsNew } from '../countries/country-rules';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository, UpdateResult } from 'typeorm';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { buildPaginationParams } from '../common/pagination';
import { idempotentSoftDelete } from '../common/soft-delete';
import { findRelatedOrFail } from '../common/relations';
import { optimisticUpdate, definedOnly } from '../common/optimistic-update';

@Injectable()
export class EventsService {
  constructor(
    @InjectRepository(Event)
    private readonly eventsRepository: Repository<Event>,
  ) {}

  /**
   * Turns bandId/countryId from the DTO into relation objects. eventId is
   * the event being updated, if any (see assertCountryAcceptsNew).
   */
  private async resolveRelations(
    manager: EntityManager,
    dto: {
      bandId?: number;
      countryId?: number | null;
    },
    eventId?: number,
  ): Promise<{ band?: Band; country?: Country | null }> {
    const relations: { band?: Band; country?: Country | null } = {};
    if (dto.bandId !== undefined) {
      relations.band = await findRelatedOrFail(
        manager,
        Band,
        dto.bandId,
        'Band',
        { lock: true },
      );
    }
    if (dto.countryId === null) {
      // The country is optional: null removes it
      relations.country = null;
    } else if (dto.countryId !== undefined) {
      relations.country = await findRelatedOrFail(
        manager,
        Country,
        dto.countryId,
        'Country',
        { lock: true },
      );
      if (!relations.country.isActive) {
        const current =
          eventId === undefined
            ? null
            : await manager.findOne(Event, {
                where: { id: eventId },
                relations: { country: true },
              });
        if (eventId !== undefined && !current) {
          throw new NotFoundException('Event not found');
        }
        assertCountryAcceptsNew(relations.country, current?.country?.id);
      }
    }
    return relations;
  }

  async create(createEventDto: CreateEventDto): Promise<Event> {
    const { bandId, countryId, ...fields } = createEventDto;
    return this.eventsRepository.manager.transaction(async (manager) => {
      const relations = await this.resolveRelations(manager, {
        bandId,
        countryId,
      });
      const events = manager.getRepository(Event);
      const event = events.create({
        ...fields,
        // A Date, so the response shows the stored UTC time, as GET does
        date: new Date(fields.date),
        ...relations,
      } as any);
      return events.save(event as unknown as Event);
    });
  }

  async findAll(pagination?: PaginationQueryDto): Promise<Event[]> {
    const { skip, take } = buildPaginationParams(pagination);

    return this.eventsRepository.find({
      skip,
      take,
      order: { createdAt: 'ASC', id: 'ASC' },
      relations: { band: true, country: true },
    });
  }

  async findOne(id: number): Promise<Event> {
    const event = await this.eventsRepository.findOne({
      where: { id },
      relations: { band: true, country: true },
    });
    if (!event) {
      throw new NotFoundException('Event not found');
    }
    return event;
  }

  async update(id: number, updateEventDto: UpdateEventDto): Promise<Event> {
    const { bandId, countryId, version, ...fields } = updateEventDto;
    await this.eventsRepository.manager.transaction(async (manager) => {
      const changes: Record<string, unknown> = {
        ...definedOnly(fields),
        ...(await this.resolveRelations(manager, { bandId, countryId }, id)),
      };

      await optimisticUpdate(
        manager.getRepository(Event),
        id,
        changes,
        'Event',
        version,
      );
    });
    return this.findOne(id);
  }

  async remove(id: number): Promise<UpdateResult> {
    return idempotentSoftDelete(this.eventsRepository, id);
  }
}
