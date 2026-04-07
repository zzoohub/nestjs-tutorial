/**
 * ========================================
 * 단위 테스트 (Unit Test)
 * ========================================
 *
 * @nestjs/testing의 Test.createTestingModule()로
 * 테스트용 모듈을 생성하고, 의존성을 Mock으로 교체합니다.
 *
 * 테스트 구조:
 *   1) beforeEach: 테스트 모듈 생성 + 서비스 인스턴스 획득
 *   2) describe: 테스트 그룹
 *   3) it: 개별 테스트 케이스
 *
 * Mock 전략:
 *   - Repository: jest.fn()으로 메서드를 Mock 처리
 *   - 외부 서비스: 가짜 구현체 주입
 *   - 실제 DB 없이 비즈니스 로직만 검증
 *
 * NestJS 테스트 유틸리티:
 *   - Test.createTestingModule(): 테스트용 IoC 컨테이너 생성
 *   - module.get<T>(): 컨테이너에서 인스턴스 획득
 *   - overrideProvider().useValue(): 프로바이더를 Mock으로 교체
 */

import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { UsersService } from './users.service';
import { User } from './entities/user.entity';

// Mock Repository 타입 - 필요한 메서드만 jest.fn()으로 정의
type MockRepository = {
  find: jest.Mock;
  findOne: jest.Mock;
  findAndCount: jest.Mock;
  create: jest.Mock;
  save: jest.Mock;
  preload: jest.Mock;
  delete: jest.Mock;
  count: jest.Mock;
};

describe('UsersService', () => {
  let service: UsersService;
  let repository: MockRepository;
  let eventEmitter: { emit: jest.Mock };

  beforeEach(async () => {
    // Mock Repository 생성
    const mockRepository: MockRepository = {
      find: jest.fn(),
      findOne: jest.fn(),
      findAndCount: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
      preload: jest.fn(),
      delete: jest.fn(),
      count: jest.fn().mockResolvedValue(1),
    };

    // Mock EventEmitter
    const mockEventEmitter = {
      emit: jest.fn(),
    };

    // 테스트 모듈 생성
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          // getRepositoryToken(Entity)으로 TypeORM Repository의 DI 토큰을 가져옵니다
          provide: getRepositoryToken(User),
          useValue: mockRepository,
        },
        {
          provide: EventEmitter2,
          useValue: mockEventEmitter,
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
    repository = module.get(getRepositoryToken(User));
    eventEmitter = module.get(EventEmitter2);
  });

  it('서비스가 정의되어 있어야 한다', () => {
    expect(service).toBeDefined();
  });

  // ─── findAll ─────────────────────────────────

  describe('findAll', () => {
    it('페이지네이션과 함께 사용자 목록을 반환해야 한다', async () => {
      const users = [{ id: 1, name: '김개발', email: 'dev@example.com' }];
      repository.findAndCount.mockResolvedValue([users, 1]);

      const result = await service.findAll(1, 10);

      expect(result.data).toEqual(users);
      expect(result.meta).toEqual({
        page: 1,
        limit: 10,
        total: 1,
        totalPages: 1,
      });
      expect(repository.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 0, take: 10 }),
      );
    });

    it('빈 결과를 올바르게 반환해야 한다', async () => {
      repository.findAndCount.mockResolvedValue([[], 0]);

      const result = await service.findAll(1, 20);

      expect(result.data).toEqual([]);
      expect(result.meta.total).toBe(0);
      expect(result.meta.totalPages).toBe(0);
    });
  });

  // ─── create ─────────────────────────────────

  describe('create', () => {
    const createDto = { name: '김개발', email: 'dev@example.com' };

    it('새 사용자를 생성하고 이벤트를 발행해야 한다', async () => {
      const savedUser = { id: 1, ...createDto, role: 'user', isActive: true, posts: [] };

      repository.findOne.mockResolvedValue(null); // 중복 없음
      repository.create.mockReturnValue(savedUser);
      repository.save.mockResolvedValue(savedUser);

      const result = await service.create(createDto);

      expect(result).toEqual(savedUser);
      expect(repository.save).toHaveBeenCalled();
      // 이벤트가 발행되었는지 확인
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        'user.created',
        expect.objectContaining({
          userId: 1,
          email: 'dev@example.com',
        }),
      );
    });

    it('이메일이 중복되면 ConflictException을 던져야 한다', async () => {
      repository.findOne.mockResolvedValue({ id: 1, email: createDto.email });

      await expect(service.create(createDto)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  // ─── findOne ─────────────────────────────────

  describe('findOne', () => {
    it('존재하는 사용자를 반환해야 한다', async () => {
      const user = { id: 1, name: '김개발', email: 'dev@example.com' };
      repository.findOne.mockResolvedValue(user);

      const result = await service.findOne(1);
      expect(result).toEqual(user);
    });

    it('존재하지 않는 사용자면 NotFoundException을 던져야 한다', async () => {
      repository.findOne.mockResolvedValue(null);

      await expect(service.findOne(999)).rejects.toThrow(NotFoundException);
    });
  });

  // ─── update ─────────────────────────────────

  describe('update', () => {
    it('사용자 정보를 수정해야 한다', async () => {
      const updated = { id: 1, name: '박개발', email: 'dev@example.com' };
      repository.preload.mockResolvedValue(updated);
      repository.save.mockResolvedValue(updated);

      const result = await service.update(1, { name: '박개발' });
      expect(result.name).toBe('박개발');
    });

    it('존재하지 않는 사용자면 NotFoundException을 던져야 한다', async () => {
      repository.preload.mockResolvedValue(undefined);

      await expect(service.update(999, { name: '없음' })).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ─── remove ─────────────────────────────────

  describe('remove', () => {
    it('사용자를 삭제해야 한다', async () => {
      repository.delete.mockResolvedValue({ affected: 1 });

      await expect(service.remove(1)).resolves.toBeUndefined();
    });

    it('존재하지 않는 사용자면 NotFoundException을 던져야 한다', async () => {
      repository.delete.mockResolvedValue({ affected: 0 });

      await expect(service.remove(999)).rejects.toThrow(NotFoundException);
    });
  });
});
