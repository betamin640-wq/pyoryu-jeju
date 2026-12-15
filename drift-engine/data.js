/*
 * 표류 엔진 데이터: 해안 장소, 부속섬, 하천(주요 15곳, MVP는 천미천), 날씨 지역
 *
 * - 좌표는 지도에서 대략 찍은 값입니다. 실제 서비스 전에 카카오맵/네이버 지도로 하나씩 확인하세요.
 * - coast 배열은 "섬을 시계 방향으로 한 바퀴" 도는 순서입니다 (북쪽 용두암 → 동쪽 → 남쪽 → 서쪽 → 다시 북쪽).
 *   표류 엔진은 이 순서를 고리로 보고, 바람에 따라 앞(+1, 시계 방향) 또는 뒤(-1)로 병을 옮깁니다.
 * - zone은 날씨를 가져올 지역입니다. 같은 zone의 장소는 같은 날씨를 씁니다.
 * - popular: 사람이 많이 몰리는 곳. 쏠림 보정에서 병이 덜 가도록 가중치를 줍니다.
 * - 절벽·출입 통제 구역 등 위험한 곳은 목록에 넣지 마세요.
 */
(function (root) {
  var DRIFT_DATA = {
    // 섬 중심(바다 쪽 방향을 계산할 때 사용)
    center: { lat: 33.37, lon: 126.55 },

    zones: [
      { id: 'jeju',     name: '제주시',    lat: 33.5000, lon: 126.5300 },
      { id: 'seongsan', name: '성산',      lat: 33.4600, lon: 126.9300 },
      { id: 'pyoseon',  name: '표선',      lat: 33.3300, lon: 126.8300 },
      { id: 'seogwipo', name: '서귀포',    lat: 33.2500, lon: 126.5600 },
      { id: 'daejeong', name: '대정',      lat: 33.2200, lon: 126.2600 },
      { id: 'hallim',   name: '한림·협재', lat: 33.4100, lon: 126.2600 },
      { id: 'midland',  name: '중산간',    lat: 33.3700, lon: 126.5300 }
    ],

    coast: [
      { id: 'yongduam',   name: '용두암',          lat: 33.5163, lon: 126.5120, zone: 'jeju',     popular: true  },
      { id: 'sanji',      name: '산지천 하구',     lat: 33.5168, lon: 126.5307, zone: 'jeju',     popular: false },
      { id: 'hwabuk',     name: '화북포구',        lat: 33.5221, lon: 126.5578, zone: 'jeju',     popular: false },
      { id: 'samyang',   name: '삼양해수욕장',    lat: 33.5255, lon: 126.5860, zone: 'jeju',     popular: false },
      { id: 'hamdeok',    name: '함덕해수욕장',    lat: 33.5432, lon: 126.6697, zone: 'jeju',     popular: true  },
      { id: 'gimnyeong',  name: '김녕해수욕장',    lat: 33.5577, lon: 126.7593, zone: 'jeju',     popular: false },
      { id: 'woljeong',   name: '월정리해변',      lat: 33.5563, lon: 126.7958, zone: 'seongsan', popular: true  },
      { id: 'sehwa',      name: '세화해변',        lat: 33.5251, lon: 126.8601, zone: 'seongsan', popular: false },
      { id: 'jongdal',    name: '종달리 해안',     lat: 33.4996, lon: 126.9036, zone: 'seongsan', popular: false },
      { id: 'ilchulbong', name: '성산일출봉',      lat: 33.4590, lon: 126.9426, zone: 'seongsan', popular: true  },
      { id: 'gwangchigi', name: '광치기해변',      lat: 33.4537, lon: 126.9238, zone: 'seongsan', popular: false },
      { id: 'seopjikoji', name: '섭지코지',        lat: 33.4240, lon: 126.9310, zone: 'seongsan', popular: true  },
      { id: 'sinsan',     name: '신산 해안',       lat: 33.3770, lon: 126.8840, zone: 'pyoseon',  popular: false },
      { id: 'cheonmi',    name: '천미천 하구',     lat: 33.3480, lon: 126.8600, zone: 'pyoseon',  popular: false },
      { id: 'pyoseon',    name: '표선해수욕장',    lat: 33.3260, lon: 126.8400, zone: 'pyoseon',  popular: false },
      { id: 'keunngeom',  name: '남원 큰엉',       lat: 33.2705, lon: 126.7038, zone: 'seogwipo', popular: false },
      { id: 'soesokkak',  name: '쇠소깍',          lat: 33.2522, lon: 126.6236, zone: 'seogwipo', popular: true  },
      { id: 'jeongbang',  name: '정방폭포',        lat: 33.2448, lon: 126.5717, zone: 'seogwipo', popular: true  },
      { id: 'cheonjiyeon', name: '천지연폭포',     lat: 33.2435, lon: 126.5611, zone: 'seogwipo', popular: true  },
      { id: 'oedolgae',   name: '외돌개',          lat: 33.2400, lon: 126.5446, zone: 'seogwipo', popular: true  },
      { id: 'gangjeong',  name: '강정천 하구',     lat: 33.2245, lon: 126.4800, zone: 'seogwipo', popular: false },
      { id: 'jungmun',    name: '중문색달해변',    lat: 33.2446, lon: 126.4110, zone: 'seogwipo', popular: true  },
      { id: 'daepyeong',  name: '대평포구',        lat: 33.2333, lon: 126.3640, zone: 'seogwipo', popular: false },
      { id: 'hwasun',     name: '화순금모래해변',  lat: 33.2373, lon: 126.3440, zone: 'daejeong', popular: false },
      { id: 'yongmeori',  name: '용머리해안',      lat: 33.2315, lon: 126.3145, zone: 'daejeong', popular: true  },
      { id: 'songaksan',  name: '송악산',          lat: 33.1990, lon: 126.2900, zone: 'daejeong', popular: false },
      { id: 'moseulpo',   name: '모슬포항',        lat: 33.2150, lon: 126.2510, zone: 'daejeong', popular: false },
      { id: 'suwolbong',  name: '수월봉',          lat: 33.2950, lon: 126.1630, zone: 'daejeong', popular: false },
      { id: 'sinchang',   name: '신창풍차해안',    lat: 33.3460, lon: 126.1770, zone: 'hallim',   popular: false },
      { id: 'geumneung',  name: '금능해변',        lat: 33.3897, lon: 126.2338, zone: 'hallim',   popular: false },
      { id: 'hyeopjae',   name: '협재해수욕장',    lat: 33.3940, lon: 126.2398, zone: 'hallim',   popular: true  },
      { id: 'ongpo',      name: '옹포포구',        lat: 33.4094, lon: 126.2551, zone: 'hallim',   popular: false },
      { id: 'gwakji',     name: '곽지해수욕장',    lat: 33.4502, lon: 126.3047, zone: 'hallim',   popular: false },
      { id: 'handam',     name: '한담해안',        lat: 33.4625, lon: 126.3113, zone: 'hallim',   popular: true  },
      { id: 'oedo',       name: '알작지(외도천 하구)', lat: 33.4943, lon: 126.4315, zone: 'jeju',  popular: false },
      { id: 'iho',        name: '이호테우해변',    lat: 33.4977, lon: 126.4532, zone: 'jeju',     popular: false }
    ],

    // 먼바다 표류 뒤 닿을 수 있는 부속섬
    islands: [
      { id: 'udo',     name: '우도',   lat: 33.5060, lon: 126.9530, zone: 'seongsan' },
      { id: 'biyangdo', name: '비양도', lat: 33.4070, lon: 126.2260, zone: 'hallim' },
      { id: 'gapado',  name: '가파도', lat: 33.1720, lon: 126.2730, zone: 'daejeong' },
      { id: 'marado',  name: '마라도', lat: 33.1170, lon: 126.2670, zone: 'daejeong' }
    ],

    // 종이비행기가 오가는 섬 안쪽 오름 (좌표는 대략값). 바람은 모두 중산간(midland) 날씨를 씁니다.
    orums: [
      { id: 'geumak',       name: '금오름',     lat: 33.3539, lon: 126.3054 },
      { id: 'saebyeol',     name: '새별오름',   lat: 33.3660, lon: 126.3571 },
      { id: 'nokkome',      name: '노꼬메오름', lat: 33.4040, lon: 126.4060 },
      { id: 'eoseungsaeng', name: '어승생악',   lat: 33.3920, lon: 126.4945 },
      { id: 'mulchat',      name: '물찻오름',   lat: 33.4170, lon: 126.6270 },
      { id: 'geomun',       name: '거문오름',   lat: 33.4530, lon: 126.7170 },
      { id: 'muryeongari',  name: '물영아리오름', lat: 33.3700, lon: 126.6930 },
      { id: 'abu',          name: '아부오름',   lat: 33.4440, lon: 126.7680 },
      { id: 'baegyagi',     name: '백약이오름', lat: 33.4330, lon: 126.7810 },
      { id: 'darangshi',    name: '다랑쉬오름', lat: 33.4777, lon: 126.8212 },
      { id: 'yongnuni',     name: '용눈이오름', lat: 33.4590, lon: 126.8320 },
      { id: 'ttarabi',      name: '따라비오름', lat: 33.3875, lon: 126.7730 },
      // 2026-12 추가 (대략값)
      { id: 'jeoji', name: '저지오름', lat: 33.3410, lon: 126.2730 },
      { id: 'jeongmul', name: '정물오름', lat: 33.3320, lon: 126.3080 },
      { id: 'wangime', name: '왕이메오름', lat: 33.3420, lon: 126.3540 },
      { id: 'barime', name: '바리메오름', lat: 33.4040, lon: 126.3800 },
      { id: 'eodo', name: '어도오름', lat: 33.4390, lon: 126.3610 },
      { id: 'handae', name: '한대오름', lat: 33.3640, lon: 126.4560 },
      { id: 'gunsan', name: '군산오름', lat: 33.2510, lon: 126.3680 },
      { id: 'gogeunsan', name: '고근산', lat: 33.2640, lon: 126.5050 },
      { id: 'miak', name: '미악산(쌀오름)', lat: 33.2850, lon: 126.5470 },
      { id: 'sara', name: '사라오름', lat: 33.3710, lon: 126.5560 },
      { id: 'yeolanji', name: '열안지오름', lat: 33.4420, lon: 126.5350 },
      { id: 'gyeonwol', name: '견월악', lat: 33.4110, lon: 126.5760 },
      { id: 'muljangori', name: '물장오리', lat: 33.4190, lon: 126.6020 },
      { id: 'jeolmul', name: '절물오름', lat: 33.4380, lon: 126.6280 },
      { id: 'sangumburi', name: '산굼부리', lat: 33.4330, lon: 126.6920 },
      { id: 'igseungi', name: '이승이오름', lat: 33.3230, lon: 126.6100 },
      { id: 'geoseunsemi', name: '거슨세미오름', lat: 33.4570, lon: 126.7380 },
      { id: 'nopeun', name: '높은오름', lat: 33.4590, lon: 126.7880 },
      { id: 'sonji', name: '손지오름', lat: 33.4440, lon: 126.8110 },
      { id: 'daerok', name: '큰사슴이오름', lat: 33.3900, lon: 126.7520 },
      { id: 'yeongjusan', name: '영주산', lat: 33.4000, lon: 126.8070 },
      { id: 'ujinjebi', name: '우진제비오름', lat: 33.4880, lon: 126.7330 }
    ],

    // 종이배가 흐르는 하천 (상류 → 하구 순서). 마지막 점이 바다와 만나는 곳이고, mouthCoastId 장소에서 유리병으로 바뀝니다.
    // 주요 하천 15곳. 대부분 평소엔 물이 없다가 큰비에 흐르는 건천이라 "비가 와야 종이배가 출발한다"는 규칙과 맞습니다.
    // source: 'osm' 인 하천은 오픈스트리트맵(© OpenStreetMap contributors, ODbL) 실제 물길에서 한라산 쪽→바다 쪽으로 6개 점을 고른 값입니다.
    //   점 이름(상류·중류…)은 구간 이름이고, 실제 지명으로 바꾸고 싶으면 name만 고치세요.
    // verified: false 인 하천(강정천·천미천)은 OSM에 이름이 없어 손으로 찍은 대략값입니다. 실제 물길로 다시 찍은 뒤 true로 바꾸세요.
    // mvp: true 인 하천만 MVP 화면·시연에 씁니다. 나머지는 확장 단계용입니다.
    // zone: 비를 재는 지역. 하구가 있는 지역의 날씨를 씁니다(천미천은 중산간).
    rivers: [
      {
        id: 'hancheon',
        name: '한천',
        zone: 'jeju',
        mouthCoastId: 'yongduam',
        lengthKm: 23.6,
        verified: true, source: 'osm', mvp: false,
        points: [
          { name: '한천 상류', lat: 33.3651, lon: 126.5320 },
          { name: '한천 중상류', lat: 33.3947, lon: 126.5396 },
          { name: '한천 중류', lat: 33.4256, lon: 126.5347 },
          { name: '한천 중하류', lat: 33.4554, lon: 126.5174 },
          { name: '한천 하류', lat: 33.4859, lon: 126.5181 },
          { name: '용연(한천 하구)', lat: 33.5157, lon: 126.5145 }
        ]
      },
      {
        id: 'oedocheon',
        name: '외도천(광령천)',
        zone: 'jeju',
        mouthCoastId: 'oedo',
        lengthKm: 21.5,
        verified: true, source: 'osm', mvp: false,
        points: [
          { name: '외도천 상류', lat: 33.3630, lon: 126.5208 },
          { name: '외도천 중상류', lat: 33.3869, lon: 126.4976 },
          { name: '외도천 중류', lat: 33.3956, lon: 126.4607 },
          { name: '외도천 중하류', lat: 33.4299, lon: 126.4487 },
          { name: '외도천 하류', lat: 33.4654, lon: 126.4455 },
          { name: '알작지(외도천 하구)', lat: 33.4953, lon: 126.4355 }
        ]
      },
      {
        id: 'sanjicheon',
        name: '산지천',
        zone: 'jeju',
        mouthCoastId: 'sanji',
        lengthKm: 10.7,
        verified: true, source: 'osm', mvp: false,
        points: [
          { name: '산지천 상류', lat: 33.4417, lon: 126.5543 },
          { name: '산지천 중상류', lat: 33.4578, lon: 126.5473 },
          { name: '산지천 중류', lat: 33.4730, lon: 126.5418 },
          { name: '산지천 중하류', lat: 33.4872, lon: 126.5430 },
          { name: '산지천 하류', lat: 33.5021, lon: 126.5381 },
          { name: '산지천 하구', lat: 33.5168, lon: 126.5307 }
        ]
      },
      {
        id: 'hwabukcheon',
        name: '화북천',
        zone: 'jeju',
        mouthCoastId: 'hwabuk',
        lengthKm: 17.6,
        verified: true, source: 'osm', mvp: false,
        points: [
          { name: '화북천 상류', lat: 33.4114, lon: 126.5897 },
          { name: '화북천 중상류', lat: 33.4397, lon: 126.5809 },
          { name: '화북천 중류', lat: 33.4635, lon: 126.5699 },
          { name: '화북천 중하류', lat: 33.4830, lon: 126.5680 },
          { name: '화북천 하류', lat: 33.5038, lon: 126.5555 },
          { name: '화북포구', lat: 33.5221, lon: 126.5578 }
        ]
      },
      {
        id: 'samsucheon',
        name: '삼수천',
        zone: 'jeju',
        mouthCoastId: 'samyang',
        lengthKm: 8,
        verified: true, source: 'osm', mvp: false,
        points: [
          { name: '삼수천 상류', lat: 33.4677, lon: 126.6012 },
          { name: '삼수천 중상류', lat: 33.4829, lon: 126.5890 },
          { name: '삼수천 중류', lat: 33.4951, lon: 126.5816 },
          { name: '삼수천 중하류', lat: 33.5049, lon: 126.5814 },
          { name: '삼수천 하류', lat: 33.5156, lon: 126.5780 },
          { name: '삼양(삼수천 하구)', lat: 33.5246, lon: 126.5801 }
        ]
      },
      {
        id: 'hyodoncheon',
        name: '효돈천',
        zone: 'seogwipo',
        mouthCoastId: 'soesokkak',
        lengthKm: 10.3,
        verified: true, source: 'osm', mvp: false,
        points: [
          { name: '효돈천 상류', lat: 33.3235, lon: 126.5938 },
          { name: '효돈천 중상류', lat: 33.3086, lon: 126.6008 },
          { name: '효돈천 중류', lat: 33.2935, lon: 126.6050 },
          { name: '효돈천 중하류', lat: 33.2822, lon: 126.6141 },
          { name: '효돈천 하류', lat: 33.2703, lon: 126.6227 },
          { name: '쇠소깍(효돈천 하구)', lat: 33.2533, lon: 126.6230 }
        ]
      },
      {
        id: 'donghongcheon',
        name: '동홍천',
        zone: 'seogwipo',
        mouthCoastId: 'jeongbang',
        lengthKm: 5.2,
        verified: true, source: 'osm', mvp: false,
        points: [
          { name: '동홍천 상류', lat: 33.2791, lon: 126.5563 },
          { name: '동홍천 중상류', lat: 33.2730, lon: 126.5635 },
          { name: '동홍천 중류', lat: 33.2667, lon: 126.5669 },
          { name: '동홍천 중하류', lat: 33.2586, lon: 126.5656 },
          { name: '동홍천 하류', lat: 33.2515, lon: 126.5672 },
          { name: '정방폭포(동홍천 하구)', lat: 33.2448, lon: 126.5715 }
        ]
      },
      {
        id: 'yeonoecheon',
        name: '연외천',
        zone: 'seogwipo',
        mouthCoastId: 'cheonjiyeon',
        lengthKm: 3.2,
        verified: true, source: 'osm', mvp: false,
        points: [
          { name: '연외천 상류', lat: 33.2646, lon: 126.5543 },
          { name: '연외천 중상류', lat: 33.2601, lon: 126.5544 },
          { name: '연외천 중류', lat: 33.2557, lon: 126.5538 },
          { name: '연외천 중하류', lat: 33.2514, lon: 126.5557 },
          { name: '연외천 하류', lat: 33.2469, lon: 126.5545 },
          { name: '천지연폭포(연외천 하구)', lat: 33.2435, lon: 126.5611 }
        ]
      },
      {
        id: 'akgeuncheon',
        name: '악근천',
        zone: 'seogwipo',
        mouthCoastId: 'gangjeong',
        lengthKm: 11.6,
        verified: true, source: 'osm', mvp: false,
        points: [
          { name: '악근천 상류', lat: 33.2928, lon: 126.5135 },
          { name: '악근천 중상류', lat: 33.2799, lon: 126.5140 },
          { name: '악근천 중류', lat: 33.2695, lon: 126.5009 },
          { name: '악근천 중하류', lat: 33.2586, lon: 126.4915 },
          { name: '악근천 하류', lat: 33.2463, lon: 126.4887 },
          { name: '악근천 하구', lat: 33.2325, lon: 126.4919 }
        ]
      },
      {
        id: 'jungmuncheon',
        name: '중문천',
        zone: 'seogwipo',
        mouthCoastId: 'jungmun',
        lengthKm: 11.9,
        verified: true, source: 'osm', mvp: false,
        points: [
          { name: '중문천 상류', lat: 33.3301, lon: 126.4555 },
          { name: '중문천 중상류', lat: 33.3180, lon: 126.4421 },
          { name: '중문천 중류', lat: 33.2966, lon: 126.4361 },
          { name: '중문천 중하류', lat: 33.2787, lon: 126.4295 },
          { name: '중문천 하류', lat: 33.2617, lon: 126.4233 },
          { name: '중문천 하구', lat: 33.2441, lon: 126.4184 }
        ]
      },
      {
        id: 'changgocheon',
        name: '창고천',
        zone: 'daejeong',
        mouthCoastId: 'hwasun',
        lengthKm: 7.9,
        verified: true, source: 'osm', mvp: false,
        points: [
          { name: '창고천 상류', lat: 33.2733, lon: 126.3723 },
          { name: '창고천 중상류', lat: 33.2603, lon: 126.3717 },
          { name: '창고천 중류', lat: 33.2582, lon: 126.3613 },
          { name: '창고천 중하류', lat: 33.2553, lon: 126.3519 },
          { name: '창고천 하류', lat: 33.2497, lon: 126.3447 },
          { name: '화순(창고천 하구)', lat: 33.2373, lon: 126.3440 }
        ]
      },
      {
        id: 'geumseongcheon',
        name: '금성천',
        zone: 'hallim',
        mouthCoastId: 'gwakji',
        lengthKm: 11.4,
        verified: true, source: 'osm', mvp: false,
        points: [
          { name: '금성천 상류', lat: 33.3697, lon: 126.3440 },
          { name: '금성천 중상류', lat: 33.3986, lon: 126.3354 },
          { name: '금성천 중류', lat: 33.4156, lon: 126.3271 },
          { name: '금성천 중하류', lat: 33.4226, lon: 126.3158 },
          { name: '금성천 하류', lat: 33.4316, lon: 126.3054 },
          { name: '금성천 하구', lat: 33.4470, lon: 126.2986 }
        ]
      },
      {
        id: 'ongpocheon',
        name: '옹포천',
        zone: 'hallim',
        mouthCoastId: 'ongpo',
        lengthKm: 7,
        verified: true, source: 'osm', mvp: false,
        points: [
          { name: '옹포천 상류', lat: 33.3637, lon: 126.3104 },
          { name: '옹포천 중상류', lat: 33.3673, lon: 126.2981 },
          { name: '옹포천 중류', lat: 33.3698, lon: 126.2860 },
          { name: '옹포천 중하류', lat: 33.3831, lon: 126.2751 },
          { name: '옹포천 하류', lat: 33.4008, lon: 126.2656 },
          { name: '옹포(옹포천 하구)', lat: 33.4094, lon: 126.2551 }
        ]
      },
      {
        id: 'gangjeongcheon',
        name: '강정천',
        zone: 'seogwipo',
        mouthCoastId: 'gangjeong',
        verified: false, mvp: false,
        points: [
          { name: '강정천 상류',   lat: 33.3200, lon: 126.5000 },
          { name: '도순 부근',     lat: 33.2800, lon: 126.4900 },
          { name: '강정 부근',     lat: 33.2500, lon: 126.4850 },
          { name: '강정천 하구',   lat: 33.2245, lon: 126.4800 }
        ]
      },
      {
        id: 'cheonmicheon',
        name: '천미천',
        zone: 'midland',
        mouthCoastId: 'cheonmi',
        verified: false, mvp: true,
        points: [
          { name: '천미천 상류',   lat: 33.4200, lon: 126.6300 },
          { name: '교래 부근',     lat: 33.4150, lon: 126.7000 },
          { name: '수산 부근',     lat: 33.3900, lon: 126.7600 },
          { name: '성읍 부근',     lat: 33.3700, lon: 126.8100 },
          { name: '하천리 부근',   lat: 33.3550, lon: 126.8450 },
          { name: '천미천 하구',   lat: 33.3480, lon: 126.8600 }
        ]
      }
    ]
  };

  root.DRIFT_DATA = DRIFT_DATA;
  if (typeof module !== 'undefined' && module.exports) module.exports = DRIFT_DATA;
})(typeof window !== 'undefined' ? window : globalThis);
