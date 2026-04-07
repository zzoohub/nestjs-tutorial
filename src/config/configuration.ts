/**
 * ========================================
 * 설정 (Configuration)
 * ========================================
 *
 * 환경변수를 구조화된 객체로 변환합니다.
 * ConfigService.get('database.path') 처럼 중첩 키로 접근할 수 있습니다.
 *
 * 프로덕션 필수:
 *   - JWT_SECRET, JWT_REFRESH_SECRET은 반드시 환경변수로 주입
 *   - openssl rand -base64 32 로 생성 (최소 256비트)
 *   - 시크릿 없이 앱이 기동되면 안 됨 → 아래에서 검증
 */

export default () => {
  const nodeEnv = process.env.NODE_ENV ?? 'development';
  const isProduction = nodeEnv === 'production';

  // 프로덕션에서 JWT 시크릿 누락 시 앱 기동 차단
  if (isProduction) {
    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET 환경변수가 설정되지 않았습니다 (프로덕션 필수)');
    }
    if (!process.env.JWT_REFRESH_SECRET) {
      throw new Error('JWT_REFRESH_SECRET 환경변수가 설정되지 않았습니다 (프로덕션 필수)');
    }
  }

  return {
    port: parseInt(process.env.PORT ?? '3000', 10),
    nodeEnv,
    isProduction,
    database: {
      path: process.env.DATABASE_PATH ?? './data.db',
    },
    jwt: {
      // 개발 환경에서만 폴백 허용, 프로덕션에서는 위에서 이미 검증됨
      secret: process.env.JWT_SECRET ?? 'dev-only-jwt-secret-do-not-use-in-production',
      refreshSecret: process.env.JWT_REFRESH_SECRET ?? 'dev-only-refresh-secret-do-not-use-in-production',
    },
  };
};
