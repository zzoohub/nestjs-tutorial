/**
 * ========================================
 * 서비스 (Service / Provider)
 * + 라이프사이클 훅 (Lifecycle Hooks)
 * + 이벤트 발행 (Event Emitting)
 * ========================================
 *
 * 서비스는 비즈니스 로직을 담당합니다.
 * @Injectable() 데코레이터로 DI 컨테이너에 등록됩니다.
 *
 * 의존성 주입 (Dependency Injection):
 *   - NestJS의 핵심 개념입니다
 *   - 생성자에 타입을 선언하면 프레임워크가 자동으로 인스턴스를 주입합니다
 *   - 인스턴스 생성/관리를 프레임워크에 위임하여 결합도를 낮춥니다
 *   - 테스트 시 Mock 객체로 쉽게 교체할 수 있습니다
 *
 * Repository 패턴:
 *   - TypeORM의 Repository는 DB 접근을 추상화합니다
 *   - find, findOne, save, update, delete 등의 메서드 제공
 *   - QueryBuilder로 복잡한 쿼리도 작성 가능
 *
 * 라이프사이클 훅 (실행 순서):
 *   1) constructor()           : 의존성 주입 (DI)
 *   2) onModuleInit()          : 모듈 초기화 완료 후 (DB 시딩, 캐시 워밍업 등)
 *   3) onApplicationBootstrap(): 모든 모듈 초기화 완료 후 (전체 앱 준비 완료)
 *   4) --- 앱 실행 중 ---
 *   5) onModuleDestroy()       : 모듈 해제 시 (리소스 정리)
 *   6) onApplicationShutdown() : 앱 종료 시 (DB 연결 해제, 진행 중인 작업 완료)
 *
 * 프로덕션 활용:
 *   - onModuleInit: 초기 데이터 로드, 외부 서비스 연결 확인
 *   - onApplicationShutdown: Graceful shutdown (진행 중인 요청 처리 완료)
 */

import {
  Injectable,
  NotFoundException,
  ConflictException,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { User } from './entities/user.entity';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserCreatedEvent } from '../notifications/listeners/notification.listener';

@Injectable() // DI 컨테이너에 등록 (Singleton 스코프가 기본값)
export class UsersService
  implements OnModuleInit, OnModuleDestroy, OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(UsersService.name);

  constructor(
    // TypeORM Repository를 주입받습니다
    // @InjectRepository()는 TypeORM 전용 주입 데코레이터입니다
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,

    // EventEmitter2를 주입받아 이벤트를 발행합니다
    // EventEmitterModule.forRoot()가 AppModule에 등록되어 있어야 합니다
    private readonly eventEmitter: EventEmitter2,
  ) {}

  // ─── 라이프사이클 훅 ─────────────────────────────────

  /**
   * 이 모듈의 모든 프로바이더가 인스턴스화된 후 호출됩니다.
   * DB 시딩, 캐시 워밍업, 외부 서비스 초기 연결 등에 사용합니다.
   */
  async onModuleInit() {
    this.logger.log('UsersService 모듈 초기화 완료');

    // 개발 환경에서만 시드 데이터 생성
    // 프로덕션에서는 마이그레이션 스크립트로 관리해야 합니다
    if (process.env.NODE_ENV !== 'production') {
      const count = await this.usersRepository.count();
      if (count === 0) {
        // bcrypt로 해시된 비밀번호로 시드 (평문 저장 금지)
        const bcrypt = await import('bcryptjs');
        const hashedPassword = await bcrypt.hash('changeme123!', 12);
        this.logger.log('초기 사용자가 없습니다. 시드 데이터를 생성합니다.');
        await this.usersRepository.save(
          this.usersRepository.create({
            name: '시드 사용자',
            email: 'seed@example.com',
            role: 'user', // 일반 사용자로 생성 (관리자 승격은 별도 프로세스)
            password: hashedPassword,
          }),
        );
      }
    }
  }

  /**
   * 모든 모듈의 onModuleInit이 완료된 후 호출됩니다.
   * 전체 앱이 준비된 후 실행해야 하는 작업에 사용합니다.
   */
  onApplicationBootstrap() {
    this.logger.log('애플리케이션 부트스트랩 완료 - 요청을 받을 준비가 되었습니다');
  }

  /**
   * 모듈이 해제될 때 호출됩니다.
   * 타이머 정리, 구독 해제 등에 사용합니다.
   */
  onModuleDestroy() {
    this.logger.log('UsersService 모듈 해제 중...');
  }

  /**
   * 앱이 종료될 때 호출됩니다. (SIGTERM, SIGINT 시그널)
   * Graceful shutdown을 구현합니다.
   *
   * signal 파라미터: 종료를 트리거한 시그널 ('SIGTERM', 'SIGINT' 등)
   * enableShutdownHooks()가 main.ts에서 호출되어야 동작합니다.
   */
  onApplicationShutdown(signal?: string) {
    this.logger.log(`애플리케이션 종료 중... (signal: ${signal})`);
    // 프로덕션: 진행 중인 작업 완료 대기, DB 커넥션 풀 정리 등
  }

  // ─── 비즈니스 로직 ─────────────────────────────────

  /**
   * 사용자 생성
   * - 이메일 중복 체크 후 저장
   * - 생성 후 이벤트를 발행하여 다른 모듈에 알림
   */
  async create(dto: CreateUserDto): Promise<User> {
    const existing = await this.usersRepository.findOne({
      where: { email: dto.email },
    });

    if (existing) {
      throw new ConflictException('이미 존재하는 이메일입니다');
    }

    const user = this.usersRepository.create(dto);
    const saved = await this.usersRepository.save(user);

    // 이벤트 발행: NotificationListener가 이 이벤트를 수신합니다
    // emit은 동기적, emitAsync는 비동기적으로 실행됩니다
    this.eventEmitter.emit(
      'user.created',
      new UserCreatedEvent(saved.id, saved.email, saved.name),
    );

    return saved;
  }

  /**
   * 사용자 목록 조회 (페이지네이션)
   *
   * [#13 수정] 무제한 조회 대신 페이지네이션으로 DoS 방지
   * skip/take 방식은 offset 기반 페이지네이션입니다.
   * 대용량 데이터에서는 커서 기반 페이지네이션이 더 효율적입니다.
   */
  async findAll(page = 1, limit = 20) {
    // 주의: relations: ['posts']로 모든 사용자의 게시글을 JOIN 로딩한다.
    // 게시글이 많은 사용자가 있을 때 응답 크기가 매우 커질 수 있다.
    // 프로덕션에서는 게시글 수만 포함하거나(loadRelationCountAndMap),
    // relations를 제거하고 별도 엔드포인트(/users/:id/posts)로 분리하는 것이 일반적이다.
    const [data, total] = await this.usersRepository.findAndCount({
      relations: ['posts'],
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * ID로 사용자 조회
   * - 없으면 404 에러
   */
  async findOne(id: number): Promise<User> {
    const user = await this.usersRepository.findOne({
      where: { id },
      relations: ['posts'],
    });

    if (!user) {
      throw new NotFoundException(`ID ${id}인 사용자를 찾을 수 없습니다`);
    }

    return user;
  }

  /**
   * 사용자 정보 수정
   * - preload: ID로 엔티티를 찾고, dto의 값을 덮어씁니다
   * - save: 변경된 필드만 UPDATE 쿼리 실행
   */
  async update(id: number, dto: UpdateUserDto): Promise<User> {
    const user = await this.usersRepository.preload({ id, ...dto });

    if (!user) {
      throw new NotFoundException(`ID ${id}인 사용자를 찾을 수 없습니다`);
    }

    return this.usersRepository.save(user);
  }

  /**
   * 사용자 삭제 (소프트 삭제 대신 하드 삭제 예시)
   * 프로덕션에서는 softDelete + @DeleteDateColumn 사용을 권장합니다
   */
  async remove(id: number): Promise<void> {
    const result = await this.usersRepository.delete(id);

    if (result.affected === 0) {
      throw new NotFoundException(`ID ${id}인 사용자를 찾을 수 없습니다`);
    }
  }
}
