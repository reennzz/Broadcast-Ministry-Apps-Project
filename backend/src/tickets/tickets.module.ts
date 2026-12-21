import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { TicketMailerService } from './ticket-mailer.service';
import { TicketsController } from './tickets.controller';
import { TicketsService } from './tickets.service';

@Module({
  imports: [AuthModule],
  controllers: [TicketsController],
  providers: [TicketsService, TicketMailerService],
})
export class TicketsModule {}
