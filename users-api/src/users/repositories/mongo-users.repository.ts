import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { UserMongo } from '../schemas/user.schema';
import { UserHistorialMongo } from '../schemas/user-historial.schema';
import { CreateUserDto } from '../dto/create-user.dto';
import { UpdateUserDto } from '../dto/update-user.dto';
import { UsersRepository } from './users.repository';

@Injectable()
export class MongoUsersRepository extends UsersRepository {
  constructor(
    @InjectModel(UserMongo.name)
    private readonly userModel: Model<UserMongo>,
    @InjectModel(UserHistorialMongo.name)
    private readonly historialModel: Model<UserHistorialMongo>,
  ) {
    super();
  }

  async create(dto: CreateUserDto) {
    const existing = await this.userModel.findOne({ email: dto.email });
    if (existing) {
      throw new ConflictException(
        `Ya existe un usuario con el email ${dto.email}`,
      );
    }
    const created = new this.userModel(dto);
    const saved = await created.save();
    await this.registrarHistorial(saved._id, 'CREATE', null, dto);
    return saved;
  }

  findAll() {
    return this.userModel.find({ deletedAt: null }).exec();
  }

  async findOne(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException(`Usuario con id ${id} no encontrado`);
    }
    const user = await this.userModel.findById(id);
    if (!user || user.deletedAt) {
      throw new NotFoundException(`Usuario con id ${id} no encontrado`);
    }
    return user;
  }

  async update(id: string, dto: UpdateUserDto) {
    const user = await this.findOne(id);
    const valoresAnteriores = user.toObject();

    const camposModificados = Object.keys(dto).filter(
      (key) => dto[key] !== user[key],
    );
    if (camposModificados.length === 0) return user;

    if (dto.email && dto.email !== user.email) {
      const existing = await this.userModel.findOne({ email: dto.email });
      if (existing) {
        throw new ConflictException(
          `Ya existe un usuario con el email ${dto.email}`,
        );
      }
    }

    const updated = await this.userModel.findByIdAndUpdate(id, dto, {
      new: true,
    });

    await this.registrarHistorial(
      user._id,
      'UPDATE',
      valoresAnteriores,
      dto,
      camposModificados,
    );
    return updated;
  }

  async remove(id: string) {
    const user = await this.findOne(id);
    const valoresAnteriores = user.toObject();
    await this.userModel.findByIdAndUpdate(id, { deletedAt: new Date() });
    await this.registrarHistorial(
      user._id,
      'DELETE',
      valoresAnteriores,
      null,
    );
    return { message: `Usuario con id ${id} eliminado` };
  }

  getHistorial(id: string) {
    if (!Types.ObjectId.isValid(id)) return Promise.resolve([]);
    return this.historialModel
      .find({ userId: new Types.ObjectId(id) })
      .sort({ timestamp: -1 })
      .exec();
  }

  private async registrarHistorial(
    userId: any,
    accion: string,
    valoresAnteriores: any,
    valoresNuevos: any,
    camposModificados?: string[],
  ) {
    if (valoresAnteriores) {
      delete valoresAnteriores._id;
      delete valoresAnteriores.__v;
      delete valoresAnteriores.createdAt;
      delete valoresAnteriores.updatedAt;
      delete valoresAnteriores.deletedAt;
    }
    const historial = new this.historialModel({
      userId,
      accion,
      valoresAnteriores,
      valoresNuevos,
      camposModificados:
        camposModificados || Object.keys(valoresNuevos || {}),
    });
    await historial.save();
  }
}
