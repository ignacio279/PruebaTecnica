import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../entities/user.entity';
import { UserHistorial } from '../entities/user-historial.entity';
import { CreateUserDto } from '../dto/create-user.dto';
import { UpdateUserDto } from '../dto/update-user.dto';
import { UsersRepository } from './users.repository';

@Injectable()
export class PostgresUsersRepository extends UsersRepository {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    @InjectRepository(UserHistorial)
    private readonly historialRepository: Repository<UserHistorial>,
  ) {
    super();
  }

  async create(dto: CreateUserDto) {
    const existing = await this.usersRepository.findOneBy({ email: dto.email });
    if (existing) {
      throw new ConflictException(
        `Ya existe un usuario con el email ${dto.email}`,
      );
    }
    const user = this.usersRepository.create(dto);
    const saved = await this.usersRepository.save(user);
    await this.registrarHistorial(saved.id, 'CREATE', null, dto);
    return saved;
  }

  findAll() {
    return this.usersRepository.find();
  }

  async findOne(id: string) {
    const user = await this.usersRepository.findOneBy({ id: Number(id) });
    if (!user) {
      throw new NotFoundException(`Usuario con id ${id} no encontrado`);
    }
    return user;
  }

  async update(id: string, dto: UpdateUserDto) {
    const user = await this.findOne(id);
    const valoresAnteriores = { ...user };

    const camposModificados = Object.keys(dto).filter(
      (key) => dto[key] !== user[key],
    );
    if (camposModificados.length === 0) return user;

    if (dto.email && dto.email !== user.email) {
      const existing = await this.usersRepository.findOneBy({
        email: dto.email,
      });
      if (existing) {
        throw new ConflictException(
          `Ya existe un usuario con el email ${dto.email}`,
        );
      }
    }

    Object.assign(user, dto);
    const updated = await this.usersRepository.save(user);

    await this.registrarHistorial(
      Number(id),
      'UPDATE',
      valoresAnteriores,
      dto,
      camposModificados,
    );
    return updated;
  }

  async remove(id: string) {
    const user = await this.findOne(id);
    const valoresAnteriores = { ...user };
    await this.usersRepository.softRemove(user);
    await this.registrarHistorial(
      Number(id),
      'DELETE',
      valoresAnteriores,
      null,
    );
    return { message: `Usuario con id ${id} eliminado` };
  }

  getHistorial(id: string) {
    return this.historialRepository.find({
      where: { userId: Number(id) },
      order: { timestamp: 'DESC' },
    });
  }

  private async registrarHistorial(
    userId: number,
    accion: string,
    valoresAnteriores: any,
    valoresNuevos: any,
    camposModificados?: string[],
  ) {
    if (valoresAnteriores) {
      delete valoresAnteriores.id;
      delete valoresAnteriores.createdAt;
      delete valoresAnteriores.updatedAt;
      delete valoresAnteriores.deletedAt;
    }
    const historial = this.historialRepository.create({
      userId,
      accion,
      valoresAnteriores,
      valoresNuevos,
      camposModificados:
        camposModificados || Object.keys(valoresNuevos || {}),
    });
    await this.historialRepository.save(historial);
  }
}
