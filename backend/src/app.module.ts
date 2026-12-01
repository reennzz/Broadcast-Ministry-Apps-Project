import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { GearModule } from './gear/gear.module';
import { MembersModule } from './members/members.module';
import { PrismaModule } from './prisma/prisma.module';
import { ScheduleModule } from './schedule/schedule.module';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    MembersModule,
    ScheduleModule,
    DashboardModule,
    GearModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
