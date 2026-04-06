import { IsIn, IsNotEmpty, IsString } from 'class-validator';

export class NotifyUserDto {
  @IsIn(['sms', 'whatsapp', 'call'])
  type: 'sms' | 'whatsapp' | 'call';

  @IsString()
  @IsNotEmpty()
  message: string;
}
