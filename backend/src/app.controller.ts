import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { SkipMaintenance } from './maintenance/maintenance.guard';

@Controller()
@SkipMaintenance()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHealth() {
    return this.appService.getHealth();
  }
}
