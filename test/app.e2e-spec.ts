/**
 * ========================================
 * E2E 테스트 (End-to-End Test)
 * ========================================
 *
 * 실제 HTTP 요청을 보내서 전체 요청 파이프라인을 테스트합니다.
 * 미들웨어 → 가드 → 인터셉터 → 파이프 → 컨트롤러 → 서비스 → DB
 *
 * 단위 테스트 vs E2E 테스트:
 *   - 단위 테스트: 서비스/컨트롤러를 격리하여 비즈니스 로직만 검증
 *   - E2E 테스트: 실제 HTTP 요청으로 전체 흐름을 검증
 *
 * supertest:
 *   - NestJS 앱을 실제 서버로 띄우지 않고 HTTP 요청을 시뮬레이션
 *   - request(app.getHttpServer()).get('/api/users') 형태로 사용
 *
 * 프로덕션 팁:
 *   - E2E 테스트용 별도 DB (in-memory SQLite 등) 사용
 *   - 각 테스트 전후로 DB 초기화
 *   - CI/CD 파이프라인에서 자동 실행
 */

import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';

describe('App (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    // 전체 AppModule로 테스트 앱을 생성합니다
    // 실제 앱과 동일한 설정을 적용합니다
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  // ─── Health Check ─────────────────────────────

  describe('/api/health (GET)', () => {
    it('200을 반환하고 상태가 ok여야 한다', () => {
      return request(app.getHttpServer())
        .get('/api/health')
        .expect(200)
        .expect((res) => {
          expect(res.body.status).toBe('ok');
        });
    });
  });

  // ─── Users CRUD ─────────────────────────────

  describe('/api/users', () => {
    it('GET /api/users - 사용자 목록을 반환해야 한다 (인증 불필요)', () => {
      return request(app.getHttpServer())
        .get('/api/users')
        .expect(200);
    });

    it('GET /api/users/me - 인증 없으면 401을 반환해야 한다', () => {
      return request(app.getHttpServer())
        .get('/api/users/me')
        .expect(401);
    });

    it('POST /api/users - 유효성 검증 실패 시 400을 반환해야 한다', () => {
      return request(app.getHttpServer())
        .post('/api/users')
        .set('Authorization', 'Bearer valid-token')
        .send({ name: 'a', email: 'invalid' }) // 이름 2글자 미만, 이메일 형식 오류
        .expect(400);
    });

    it('POST /api/users - 유효한 데이터로 사용자를 생성해야 한다', () => {
      return request(app.getHttpServer())
        .post('/api/users')
        .set('Authorization', 'Bearer valid-token')
        .send({ name: '테스트유저', email: 'e2e-test@example.com' })
        .expect(201);
    });
  });
});
