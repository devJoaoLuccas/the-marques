import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Inject,
  Param,
  Put,
} from '@nestjs/common';
import { ApiResponse, ApiTags } from '@nestjs/swagger';
import { deviceName } from '../../../../shared/http/device-name.js';
import { ApiErrors, CurrentSession } from '../../../../shared/http/decorators.js';
import type { AuthenticatedSession } from '../../../../shared/http/request.js';
import { idParam } from '../../../../shared/http/schemas.js';
import { Devices } from '../../application/devices.js';
import {
  devicesResponse,
  registerDeviceBody,
  registeredDevice,
  type DevicesResponse,
  type RegisterDeviceBody,
  type RegisteredDevice,
} from './schemas.js';

@ApiTags('Avisos')
@Controller('notice-devices')
export class DevicesController {
  constructor(@Inject(Devices) private readonly devices: Devices) {}

  @Get()
  @ApiResponse({ status: 200, standardSchema: devicesResponse })
  @ApiErrors(401)
  async list(@CurrentSession() auth: AuthenticatedSession): Promise<DevicesResponse> {
    const found = await this.devices.list(auth.userId);
    return found.map(({ sessionId, ...device }) => ({
      ...device,
      current: sessionId === auth.sessionId,
    }));
  }

  /** Repetir o registro do mesmo navegador não cria outro. */
  @Put()
  @ApiResponse({ status: 200, standardSchema: registeredDevice })
  @ApiErrors(400, 401, 422)
  register(
    @CurrentSession() auth: AuthenticatedSession,
    @Body({ schema: registerDeviceBody }) address: RegisterDeviceBody,
    @Headers('user-agent') userAgent: string | undefined,
  ): Promise<RegisteredDevice> {
    return this.devices.register({ ...auth, address, device: deviceName(userAgent) });
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiResponse({ status: 204 })
  @ApiErrors(400, 401, 404)
  remove(
    @CurrentSession() { userId }: AuthenticatedSession,
    @Param('id', { schema: idParam }) id: string,
  ): Promise<void> {
    return this.devices.remove(userId, id);
  }
}
