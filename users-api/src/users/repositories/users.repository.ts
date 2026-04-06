import { CreateUserDto } from '../dto/create-user.dto';
import { UpdateUserDto } from '../dto/update-user.dto';

export abstract class UsersRepository {
  abstract create(dto: CreateUserDto): Promise<any>;
  abstract findAll(): Promise<any[]>;
  abstract findOne(id: string): Promise<any>;
  abstract update(id: string, dto: UpdateUserDto): Promise<any>;
  abstract remove(id: string): Promise<{ message: string }>;
  abstract getHistorial(id: string): Promise<any[]>;
}
