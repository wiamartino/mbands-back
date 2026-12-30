import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { EventsService } from './events.service';
import { CreateEventDto } from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles/roles.guard';
import { RequireRole } from '../auth/roles/require-role.decorator';
import { RoleName } from '../auth/roles/role-name.enum';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { ApiErrors } from '../common/api-errors';
import { ParseIdPipe } from '../common/int-range';

@ApiTags('Events')
@ApiBearerAuth('access-token')
@ApiErrors(401, 429)
@Controller('events')
@UseGuards(JwtAuthGuard, RolesGuard)
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @RequireRole(RoleName.Editor)
  @ApiErrors(400, 404)
  @Post()
  create(@Body() createEventDto: CreateEventDto) {
    return this.eventsService.create(createEventDto);
  }

  @ApiErrors(400)
  @Get()
  findAll(@Query() pagination: PaginationQueryDto = new PaginationQueryDto()) {
    return this.eventsService.findAll(pagination);
  }

  @ApiErrors(400, 404)
  @Get(':id')
  findOne(@Param('id', ParseIdPipe) id: number) {
    return this.eventsService.findOne(id);
  }

  @RequireRole(RoleName.Editor)
  @ApiErrors(400, 404, 409)
  @Patch(':id')
  update(
    @Param('id', ParseIdPipe) id: number,
    @Body() updateEventDto: UpdateEventDto,
  ) {
    return this.eventsService.update(id, updateEventDto);
  }

  @RequireRole(RoleName.Admin)
  @ApiErrors(400, 404, 409)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseIdPipe) id: number): Promise<void> {
    await this.eventsService.remove(id);
  }
}
