/**
 * ========================================
 * 캐싱 (@nestjs/cache-manager)
 * ========================================
 *
 * NestJS의 캐싱은 두 가지 방식으로 사용할 수 있습니다:
 *
 * 1) @UseInterceptors(CacheInterceptor) + @CacheKey / @CacheTTL
 *    → 컨트롤러 레벨에서 선언적으로 캐싱 (GET 요청 자동 캐싱)
 *
 * 2) CACHE_MANAGER를 직접 주입받아 수동으로 get/set/del
 *    → 서비스 레벨에서 세밀한 제어가 필요할 때
 *
 * 캐시 저장소:
 *   - 기본: 인메모리 (단일 인스턴스용)
 *   - 프로덕션: Redis (cache-manager-redis-store)
 *   - 멀티 인스턴스 환경에서는 반드시 Redis 같은 외부 저장소 사용
 *
 * 캐시 무효화 전략:
 *   - TTL 기반: 일정 시간 후 자동 만료
 *   - 수동 무효화: CUD 작업 시 관련 캐시 삭제
 *   - 태그 기반: 관련 캐시를 그룹으로 무효화 (Redis 필요)
 */

import { Injectable, Logger } from '@nestjs/common';
import { Cache, CACHE_MANAGER } from '@nestjs/cache-manager';
import { Inject } from '@nestjs/common';

/**
 * 캐시 서비스 - 프로덕션 패턴
 *
 * CACHE_MANAGER를 직접 주입받아 사용하는 방식입니다.
 * 자동 캐싱 인터셉터보다 세밀한 제어가 가능합니다.
 */
@Injectable()
export class CacheService {
  private readonly logger = new Logger(CacheService.name);

  constructor(
    // CACHE_MANAGER 토큰으로 캐시 매니저를 주입받습니다
    // 문자열 토큰이므로 @Inject() 데코레이터가 필요합니다
    @Inject(CACHE_MANAGER)
    private readonly cacheManager: Cache,
  ) {}

  /**
   * 캐시에서 값을 가져오고, 없으면 팩토리 함수를 실행하여 캐시에 저장
   * "Cache-Aside" 패턴의 구현입니다.
   *
   * 사용 예:
   *   const users = await cacheService.getOrSet(
   *     'users:all',
   *     () => usersRepository.find(),
   *     60_000  // 60초 TTL
   *   );
   */
  async getOrSet<T>(
    key: string,
    factory: () => Promise<T>,
    ttlMs = 30_000,
  ): Promise<T> {
    const cached = await this.cacheManager.get<T>(key);

    if (cached != null) {
      this.logger.debug(`캐시 히트: ${key}`);
      return cached;
    }

    this.logger.debug(`캐시 미스: ${key}`);
    const value = await factory();
    await this.cacheManager.set(key, value, ttlMs);
    return value;
  }

  /**
   * 특정 패턴의 캐시를 무효화합니다.
   * CUD 작업 후 관련 캐시를 삭제할 때 사용합니다.
   */
  async invalidate(key: string): Promise<void> {
    await this.cacheManager.del(key);
    this.logger.debug(`캐시 무효화: ${key}`);
  }
}
