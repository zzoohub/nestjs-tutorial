/**
 * ========================================
 * 미들웨어 (Middleware)
 * ========================================
 *
 * 미들웨어는 라우트 핸들러 이전에 실행되는 함수입니다.
 * Express 미들웨어와 동일한 개념으로, req/res 객체에 직접 접근합니다.
 *
 * 실행 순서: 미들웨어 → Guard → Interceptor → Pipe → Controller
 *
 * 주요 용도:
 *   - 요청 로깅
 *   - 인증 토큰 파싱 (req.user에 사용자 정보 첨부)
 *   - CORS, 헬멧 등 보안 헤더
 *   - 요청 본문 파싱
 */

import { Injectable, NestMiddleware, Logger } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

@Injectable()
export class LoggerMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  use(req: Request, res: Response, next: NextFunction) {
    const { method, originalUrl } = req;
    const startTime = Date.now();

    // 요청 URL만 로깅하고 요청 본문(req.body)은 로깅하지 않는다.
    // 로그인 비밀번호, 개인정보 등이 로그에 남으면 로그 파일 탈취 시 심각한 유출이 된다.
    // 프로덕션에서는 민감한 경로(/auth/*)에 대해 쿼리 파라미터도 마스킹을 고려해야 한다.

    // 응답이 완료된 후 로그 출력
    res.on('finish', () => {
      const { statusCode } = res;
      const duration = Date.now() - startTime;

      // 상태 코드에 따라 로그 레벨을 다르게 설정
      const logMessage = `${method} ${originalUrl} ${statusCode} - ${duration}ms`;

      if (statusCode >= 500) {
        this.logger.error(logMessage);
      } else if (statusCode >= 400) {
        this.logger.warn(logMessage);
      } else {
        this.logger.log(logMessage);
      }
    });

    next(); // 반드시 next()를 호출해야 다음 단계로 진행됩니다
  }
}
