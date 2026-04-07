/**
 * ========================================
 * 커스텀 프로바이더 (Custom Providers)
 * ========================================
 *
 * NestJS의 DI 컨테이너는 4가지 방식으로 프로바이더를 등록할 수 있습니다.
 *
 * 1) useClass   : 클래스를 인스턴스화하여 제공 (기본 @Injectable과 동일)
 * 2) useValue   : 이미 만들어진 값(객체, 상수 등)을 제공
 * 3) useFactory : 팩토리 함수의 반환값을 제공 (비동기 가능, 다른 프로바이더 주입 가능)
 * 4) useExisting: 기존 프로바이더의 별칭(alias)을 만듦
 *
 * 주입 토큰:
 *   - 클래스 자체가 토큰이 됨 (일반적인 경우)
 *   - 문자열 토큰: @Inject('TOKEN_NAME')으로 주입
 *   - Symbol 토큰: 충돌 방지가 필요할 때
 *
 * 사용처:
 *   - 외부 라이브러리 래핑 (SDK 클라이언트 등)
 *   - 환경별 다른 구현체 주입 (프로덕션 vs 테스트)
 *   - 설정 값이나 상수 주입
 *   - 인터페이스 기반 프로그래밍 (DIP 원칙)
 */

import { ConfigService } from '@nestjs/config';

/**
 * Provider 토큰 상수
 * 문자열 직접 사용 대신 상수로 정의하면 오타 방지 + IDE 자동완성
 */
export const APP_CONFIG = 'APP_CONFIG';
export const DATE_SERVICE = 'DATE_SERVICE';

/**
 * 앱 설정 인터페이스
 * useFactory로 생성하여 타입 안전하게 사용
 */
export interface AppConfig {
  name: string;
  version: string;
  environment: string;
  isProduction: boolean;
}

/**
 * 날짜 서비스 인터페이스
 * 테스트에서 시간을 고정할 수 있도록 추상화
 */
export interface DateService {
  now(): Date;
  toISOString(): string;
}

/**
 * 실제 날짜 서비스 구현
 */
class RealDateService implements DateService {
  now(): Date {
    return new Date();
  }
  toISOString(): string {
    return new Date().toISOString();
  }
}

/**
 * useValue 프로바이더
 * 이미 존재하는 값을 DI 컨테이너에 등록합니다.
 * 상수, 외부 라이브러리 인스턴스, Mock 객체 등에 사용.
 *
 * 사용 방법: @Inject(DATE_SERVICE) private dateService: DateService
 */
export const DateServiceProvider = {
  provide: DATE_SERVICE,
  useValue: new RealDateService(),
};

/**
 * useFactory 프로바이더
 * 팩토리 함수로 동적으로 인스턴스를 생성합니다.
 * inject 배열에 지정한 프로바이더가 팩토리 함수의 인자로 전달됩니다.
 *
 * 장점:
 *   - 다른 프로바이더(ConfigService 등)에 의존하는 설정 생성
 *   - 비동기 팩토리 지원 (DB 연결 등)
 *   - 조건부 인스턴스 생성
 *
 * 사용 방법: @Inject(APP_CONFIG) private appConfig: AppConfig
 */
export const AppConfigProvider = {
  provide: APP_CONFIG,
  useFactory: (configService: ConfigService): AppConfig => {
    const env = configService.get('NODE_ENV', 'development');
    return {
      name: 'NestJS Tutorial',
      version: '1.0.0',
      environment: env,
      isProduction: env === 'production',
    };
  },
  inject: [ConfigService], // 팩토리 함수에 주입할 프로바이더
};
