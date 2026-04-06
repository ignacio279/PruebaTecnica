import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as twilio from 'twilio';

@Injectable()
export class NotificationsService {
  private client: twilio.Twilio;
  private twilioPhone: string;
  private twilioWhatsapp: string;

  constructor(private configService: ConfigService) {
    const sid = this.configService.get('TWILIO_ACCOUNT_SID');
    const token = this.configService.get('TWILIO_AUTH_TOKEN');
    this.twilioPhone = this.configService.get<string>('TWILIO_PHONE_NUMBER')!;
    this.twilioWhatsapp = this.configService.get<string>('TWILIO_WHATSAPP_NUMBER') || this.twilioPhone;

    if (sid && token && sid.startsWith('AC')) {
      this.client = twilio.default(sid, token);
    }
  }

  private checkClient() {
    if (!this.client) {
      throw new Error('Twilio no está configurado. Configurá las credenciales en el .env');
    }
  }

  async sendSms(to: string, message: string) {
    this.checkClient();
    return this.client.messages.create({
      body: message,
      from: this.twilioPhone,
      to,
    });
  }

  async sendWhatsapp(to: string, message: string) {
    this.checkClient();
    return this.client.messages.create({
      body: message,
      from: `whatsapp:${this.twilioWhatsapp}`,
      to: `whatsapp:${to}`,
    });
  }

  async makeCall(to: string, message: string) {
    this.checkClient();
    return this.client.calls.create({
      twiml: `<Response><Say language="es-ES">${message}</Say></Response>`,
      from: this.twilioPhone,
      to,
    });
  }
}
