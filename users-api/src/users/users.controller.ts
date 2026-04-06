import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { NotifyUserDto } from './dto/notify-user.dto';

@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly notificationsService: NotificationsService,
  ) {}

  @Post()
  create(@Body() createUserDto: CreateUserDto) {
    return this.usersService.create(createUserDto);
  }

  @Get()
  findAll() {
    return this.usersService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.usersService.findOne(id);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() updateUserDto: UpdateUserDto) {
    return this.usersService.update(id, updateUserDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.usersService.remove(id);
  }

  @Get(':id/historial')
  getHistorial(@Param('id') id: string) {
    return this.usersService.getHistorial(id);
  }

  @Post(':id/notify')
  async notify(
    @Param('id') id: string,
    @Body() notifyUserDto: NotifyUserDto,
  ) {
    const user = await this.usersService.findOne(id);

    switch (notifyUserDto.type) {
      case 'sms':
        await this.notificationsService.sendSms(
          user.telefono,
          notifyUserDto.message,
        );
        break;
      case 'whatsapp':
        await this.notificationsService.sendWhatsapp(
          user.telefono,
          notifyUserDto.message,
        );
        break;
      case 'call':
        await this.notificationsService.makeCall(
          user.telefono,
          notifyUserDto.message,
        );
        break;
    }

    return { message: `Notificación de tipo ${notifyUserDto.type} enviada a ${user.nombre}` };
  }
}
