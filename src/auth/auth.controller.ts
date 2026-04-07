/**
 * ========================================
 * 인증 컨트롤러 (Auth Controller)
 * ========================================
 *
 * 회원가입, 로그인, 토큰 갱신 엔드포인트를 제공합니다.
 *
 * 인증 흐름 요약:
 *   POST /auth/register  → 회원가입 + JWT 발급
 *   POST /auth/login     → 로그인 (Local Strategy) + JWT 발급
 *   POST /auth/refresh   → Refresh Token으로 새 Access Token 발급
 *   GET  /auth/profile   → 현재 인증된 사용자 정보 (JWT 필요)
 */

import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  Request,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiTags, ApiOperation, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { LocalAuthGuard } from './guards/local-auth.guard';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /**
   * POST /api/v1/auth/register
   * 회원가입 — 인증 불필요
   *
   * @Throttle: 회원가입은 60초에 3회로 제한 (스팸 가입 방지)
   */
  @Post('register')
  @Public()
  @Throttle({ default: { ttl: 60_000, limit: 3 } })
  @ApiOperation({ summary: '회원가입' })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  /**
   * POST /api/v1/auth/login
   * 로그인 — LocalAuthGuard가 이메일+비밀번호 검증
   *
   * @Throttle: 로그인은 60초에 5회로 제한 (브루트포스 공격 방지)
   */
  @Post('login')
  @Public()
  @UseGuards(LocalAuthGuard)
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @ApiOperation({ summary: '로그인 (JWT 토큰 발급)' })
  @ApiBody({ type: LoginDto })
  login(@Request() req: { user: any }) {
    return this.authService.login(req.user);
  }

  /**
   * POST /api/v1/auth/refresh
   * Refresh Token으로 새 토큰 쌍 발급
   */
  @Post('refresh')
  @Public()
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @ApiOperation({ summary: 'Access Token 갱신' })
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refreshTokens(dto.refreshToken);
  }

  /**
   * GET /api/v1/auth/profile
   * 현재 인증된 사용자 정보 — JWT 필요
   */
  @Get('profile')
  @ApiBearerAuth()
  @ApiOperation({ summary: '내 프로필 조회 (JWT 필요)' })
  getProfile(@CurrentUser() user: { id: number; email: string; role: string }) {
    return user;
  }
}
