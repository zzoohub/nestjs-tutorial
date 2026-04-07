/**
 * ========================================
 * 인증 서비스 (Authentication Service)
 * ========================================
 *
 * 회원가입, 로그인, JWT 발급을 처리합니다.
 *
 * 인증 흐름:
 *   1) 회원가입: 비밀번호를 bcrypt로 해시 → DB 저장
 *   2) 로그인:  이메일+비밀번호 검증 → JWT 토큰 발급
 *   3) 인증된 요청: JWT 토큰 → JwtStrategy가 검증 → req.user에 페이로드 첨부
 *
 * JWT (JSON Web Token):
 *   - Header: 알고리즘 + 토큰 타입
 *   - Payload: 사용자 정보 (sub, email 등) — 민감 정보 넣지 말 것!
 *   - Signature: 서버의 시크릿으로 서명 (변조 방지)
 *
 * 프로덕션 필수 사항:
 *   - Access Token (짧은 만료) + Refresh Token (긴 만료) 패턴
 *   - Refresh Token은 DB에 저장하여 무효화 가능하게
 *   - 비밀번호 해시는 반드시 bcrypt/argon2 사용 (절대 평문 저장 금지)
 *   - JWT 시크릿은 최소 256비트 이상의 랜덤 문자열
 */

import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { User } from '../users/entities/user.entity';
import { RegisterDto } from './dto/register.dto';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { UserCreatedEvent } from '../notifications/listeners/notification.listener';

// JWT 페이로드 타입 — 토큰에 담기는 정보
export interface JwtPayload {
  sub: number;    // subject: 사용자 ID (JWT 표준 클레임)
  email: string;
  role: string;
}

// 로그인 응답 타입
export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: {
    id: number;
    name: string;
    email: string;
    role: string;
  };
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly refreshSecret: string;

  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly eventEmitter: EventEmitter2,
  ) {
    // Refresh Token 시크릿을 단일 소스에서 읽음 (configuration.ts)
    this.refreshSecret = this.configService.get<string>('jwt.refreshSecret')!;
  }

  /**
   * 회원가입
   * - 이메일 중복 체크
   * - 비밀번호 bcrypt 해시 (salt rounds: 12)
   * - DB 저장 후 JWT 발급
   */
  async register(dto: RegisterDto): Promise<AuthResponse> {
    const existing = await this.usersRepository.findOne({
      where: { email: dto.email },
    });

    if (existing) {
      throw new ConflictException('이미 가입된 이메일입니다');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 12);

    const user = this.usersRepository.create({
      name: dto.name,
      email: dto.email,
      password: hashedPassword,
      // role은 항상 'user'로 고정 — 관리자 승격은 별도 관리자 API로만 가능
    });

    const saved = await this.usersRepository.save(user);
    this.logger.log(`새 사용자 가입: ${saved.email}`);

    this.eventEmitter.emit(
      'user.created',
      new UserCreatedEvent(saved.id, saved.email, saved.name),
    );

    return this.generateTokens(saved);
  }

  /**
   * 로그인 - Local Strategy에서 호출
   * - 이메일로 사용자 조회 (password 필드 포함)
   * - bcrypt.compare로 비밀번호 검증
   */
  async validateUser(email: string, password: string): Promise<User> {
    const user = await this.usersRepository.findOne({
      where: { email },
      select: ['id', 'name', 'email', 'password', 'role', 'isActive'],
    });

    if (!user?.password) {
      // 로그인 실패는 보안 이벤트로 로깅한다.
      // 동일 IP/계정에서 반복 실패 시 브루트포스 공격 탐지가 가능하다.
      // 단, 클라이언트 응답은 "이메일 또는 비밀번호" 통합 메시지로 통일하여
      // 계정 존재 여부를 유추할 수 없게 한다 (사용자 열거 공격 방지).
      this.logger.warn(`로그인 실패 (계정 없음 또는 비밀번호 미설정): ${email}`);
      throw new UnauthorizedException('이메일 또는 비밀번호가 올바르지 않습니다');
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      this.logger.warn(`로그인 실패 (비밀번호 불일치): ${email}`);
      throw new UnauthorizedException('이메일 또는 비밀번호가 올바르지 않습니다');
    }

    if (!user.isActive) {
      this.logger.warn(`비활성 계정 로그인 시도: ${email}`);
      throw new UnauthorizedException('비활성화된 계정입니다');
    }

    return user;
  }

  /**
   * 로그인 성공 후 JWT 토큰 쌍 발급
   */
  async login(user: User): Promise<AuthResponse> {
    this.logger.log(`로그인 성공: ${user.email}`);
    return this.generateTokens(user);
  }

  /**
   * Refresh Token으로 새 Access Token 발급
   *
   * [교육용 경고] 현재 Refresh Token은 서버에 저장되지 않는다 (stateless).
   * 이 방식의 위험:
   *   - 토큰이 탈취되면 7일 동안 공격자가 Access Token을 계속 갱신할 수 있다
   *   - 서버 측에서 특정 Refresh Token을 무효화할 방법이 없다
   *   - 로그아웃해도 기존 토큰이 유효하다
   *
   * 프로덕션에서는 반드시:
   *   - Refresh Token 해시를 DB에 저장하고, 사용 시 삭제 (Token Rotation)
   *   - 이미 사용된 토큰으로 갱신 시도 시 해당 사용자의 모든 세션 폐기 (탈취 감지)
   *   - 로그아웃 시 DB에서 토큰 삭제
   */
  async refreshTokens(refreshToken: string): Promise<AuthResponse> {
    try {
      const payload = this.jwtService.verify<JwtPayload>(refreshToken, {
        secret: this.refreshSecret,
      });

      const user = await this.usersRepository.findOne({
        where: { id: payload.sub },
      });

      if (!user) {
        throw new UnauthorizedException('사용자를 찾을 수 없습니다');
      }

      if (!user.isActive) {
        throw new UnauthorizedException('비활성화된 계정입니다');
      }

      return this.generateTokens(user);
    } catch (error) {
      if (error instanceof UnauthorizedException) throw error;
      throw new UnauthorizedException('유효하지 않은 리프레시 토큰입니다');
    }
  }

  /**
   * Access Token + Refresh Token 쌍 생성
   */
  private generateTokens(user: User): AuthResponse {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    return {
      accessToken: this.jwtService.sign(payload, {
        expiresIn: '15m',
      }),
      refreshToken: this.jwtService.sign(payload, {
        secret: this.refreshSecret,
        expiresIn: '7d',
      }),
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    };
  }
}
