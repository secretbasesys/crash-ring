/* CRASH RING — data tables */
(function () {
  const D = {};

  D.VERSION = '1.3.0';

  D.CHARS = [
    {
      id: 'blaze', name: '블레이즈', en: 'BLAZE', tag: '주먹 파이터',
      blurb: '빠른 3연타와 균형 잡힌 체력. 처음 잡기 좋은 올라운더.',
      hp: 112, speed: 254, dmg: [11, 12, 21], reach: 64, atkSpeed: 1.0,
      crit: 0.06, dashCd: 0.60, dashDist: 152, takeMul: 1.0, kbMul: 1.0,
      col: '#E63946', aura: '#FF6A3D', fist: '#FFC93C', hands: [[11, -79], [-7, -50]],
      passive: { name: '타오르는 혼', desc: '콤보가 끊기지 않으면 공격력이 최대 +24%까지 달아오른다.' },
      ult: { name: '불꽃 폭풍', desc: '주변을 불바다로 만들어 12연타를 퍼붓고 모두 태운다.', col: '#FF6A2F' },
      full: 'blaze_full', port: 'blaze_port'
    },
    {
      id: 'volt', name: '볼트', en: 'VOLT', tag: '번개 스케이터',
      blurb: '가장 빠른 발과 짧은 회피 쿨다운. 얇은 체력을 손맛으로 메운다.',
      hp: 92, speed: 308, dmg: [9, 10, 18], reach: 60, atkSpeed: 1.12,
      crit: 0.10, dashCd: 0.46, dashDist: 188, takeMul: 1.06, kbMul: 0.95,
      col: '#22C3E6', aura: '#5AE0FF', fist: '#FFE45E', hands: [[-36, -80], [38, -75]],
      passive: { name: '정전기', desc: '저스트 회피가 터지면 회피가 곧바로 돌아오고 주변이 감전된다.' },
      ult: { name: '천둥 질주', desc: '번개가 되어 네 번 관통하고 지나간 자리에 뇌격을 남긴다.', col: '#5AE0FF' },
      full: 'volt_full', port: 'volt_port'
    },
    {
      id: 'tank', name: '탱크', en: 'TANK', tag: '철갑 곰',
      blurb: '느리지만 단단하고 한 방이 무겁다. 방패병을 정면으로 부순다.',
      hp: 154, speed: 212, dmg: [15, 16, 29], reach: 74, atkSpeed: 0.86,
      crit: 0.04, dashCd: 0.72, dashDist: 128, takeMul: 0.84, kbMul: 1.25,
      col: '#C98B3E', aura: '#FFB347', fist: '#FFD98A', hands: [[-42, -32], [38, -37]],
      passive: { name: '고철 방벽', desc: '차징 중에는 받는 피해가 절반. 체력 35% 이하에서 주먹이 무거워진다.' },
      ult: { name: '대지 분쇄', desc: '바닥을 내리쳐 세 겹 충격파로 모두를 띄우고 경직시킨다.', col: '#FFB347' },
      full: 'tank_full', port: 'tank_port'
    }
  ];

  D.ENEMIES = {
    thug: { name: '깡패', hp: 40, r: 21, h: 104, speed: 112, dmg: 8, tele: 0.55, cd: 1.5, reach: 58, arc: 1.25, coin: 3, kb: 1 },
    shield: { name: '방패병', hp: 64, r: 23, h: 108, speed: 82, dmg: 11, tele: 0.72, cd: 1.9, reach: 62, arc: 1.0, guard: true, coin: 5, kb: 0.6 },
    runner: { name: '칼잡이', hp: 31, r: 18, h: 98, speed: 156, dmg: 7, tele: 0.78, cd: 1.6, reach: 46, arc: 0.9, dash: 430, coin: 3, kb: 1 },
    bomber: { name: '폭탄병', hp: 34, r: 19, h: 100, speed: 94, dmg: 12, tele: 0.95, cd: 2.2, range: 300, coin: 4, kb: 1 },
    brute: { name: '덩치', hp: 115, r: 29, h: 138, speed: 84, dmg: 16, tele: 0.88, cd: 2.0, reach: 98, arc: 2.6, coin: 8, kb: 0.35 },
    drone: { name: '드론', hp: 27, r: 17, h: 76, speed: 126, dmg: 6, tele: 0.80, cd: 1.9, range: 320, coin: 4, kb: 1.4, fly: true }
  };

  D.BOSSES = {
    jo: { name: '아이언 조', en: 'IRON JO', title: '바이크 두목', hp: 460, r: 40, h: 186, speed: 118, col: '#8EF0A0', coin: 70, icon: 'boss_jo' },
    rip: { name: '미스 립', en: 'MISS RIP', title: '쌍권총 사수', hp: 430, r: 34, h: 178, speed: 150, col: '#FF7BD5', coin: 80, icon: 'boss_rip' },
    queen: { name: '네온 퀸', en: 'NEON QUEEN', title: '클럽의 여왕', hp: 600, r: 36, h: 190, speed: 142, col: '#B07BFF', coin: 95, icon: 'boss_queen' },
    crane: { name: '크레인 빅', en: 'CRANE VIC', title: '부두의 왕', hp: 735, r: 46, h: 216, speed: 88, col: '#7CDFFF', coin: 115, icon: 'boss_crane' },
    king: { name: '골리앗 킹', en: 'GOLIATH KING', title: '무패 챔피언', hp: 800, r: 44, h: 214, speed: 104, col: '#FFD23F', coin: 130, icon: 'boss_king' }
  };

  D.ARENAS = [
    {
      id: 'alley', name: '네온 뒷골목', en: 'NEON ALLEY', bg: 'bg_alley', vista: 'vista_alley',
      tint: '#FF2FA0', ink: '#2A0E24', waves: 5, boss: 'jo',
      sub: '비에 젖은 아스팔트, 깨진 네온 간판. 첫 무대.',
      enemyMix: [['thug', 6], ['thug', 5, 'shield', 2], ['thug', 3, 'runner', 3, 'bomber', 2], ['brute', 1, 'thug', 4, 'shield', 2], ['brute', 2, 'shield', 2, 'runner', 2]]
    },
    {
      id: 'roof', name: '옥상 헬기장', en: 'ROOFTOP HELIPAD', bg: 'bg_roof', vista: 'vista_roof',
      tint: '#3FA9FF', ink: '#0C1B2A', waves: 5, boss: 'rip', hpMul: 1.22,
      sub: '바람 부는 옥상. 발밑이 떨어져도 링은 계속된다.',
      enemyMix: [['thug', 5, 'runner', 2], ['shield', 3, 'drone', 2, 'bomber', 1], ['brute', 1, 'thug', 3, 'drone', 2, 'runner', 1], ['runner', 3, 'bomber', 2, 'brute', 1, 'shield', 1], ['brute', 2, 'bomber', 2, 'drone', 2, 'runner', 2]]
    },
    {
      id: 'club', name: '지하 격투 클럽', en: 'UNDERGROUND CLUB', bg: 'bg_club', vista: 'vista_club',
      tint: '#B07BFF', ink: '#140A22', waves: 5, boss: 'queen', hpMul: 1.18,
      sub: '철망 케이지와 스포트라이트. 빛 안에 서면 주먹이 뜨거워진다.',
      gimmick: 'spotlight',
      enemyMix: [['thug', 4, 'runner', 3], ['shield', 3, 'bomber', 2], ['brute', 1, 'runner', 3, 'shield', 2], ['brute', 2, 'bomber', 2, 'thug', 3], ['brute', 2, 'runner', 3, 'bomber', 2]]
    },
    {
      id: 'dock', name: '항구 크레인 부두', en: 'CRANE DOCKS', bg: 'bg_dock', vista: 'vista_dock',
      tint: '#45C8FF', ink: '#0A1620', waves: 5, boss: 'crane', hpMul: 1.26,
      sub: '밤바다 위 컨테이너 링. 크레인 갈고리가 수시로 떨어진다.',
      gimmick: 'crane',
      enemyMix: [['thug', 4, 'shield', 1], ['runner', 3, 'bomber', 2], ['drone', 2, 'brute', 1, 'thug', 2], ['shield', 3, 'runner', 2, 'brute', 1], ['brute', 2, 'bomber', 2, 'drone', 2]]
    },
    {
      id: 'ring', name: '챔피언 콜로세움', en: 'CHAMPION COLOSSEUM', bg: 'bg_ring', vista: 'vista_ring',
      tint: '#FFC93C', ink: '#2A1206', waves: 5, boss: 'king', hpMul: 1.32,
      sub: '관중이 내려다보는 마지막 링. 챔피언이 기다린다.',
      enemyMix: [['thug', 4, 'shield', 1], ['brute', 1, 'shield', 1, 'runner', 2], ['drone', 2, 'bomber', 2, 'thug', 2], ['brute', 2, 'runner', 2, 'shield', 1], ['brute', 2, 'shield', 2, 'drone', 2, 'bomber', 1]]
    }
  ];

  /* 28 comic skill cards. every card shows its per-stack value; 3 stacks evolve it. */
  D.SKILLS = [
    { id: 'bolt', name: '번개 너클', evo: '폭풍 너클', icon: 'ic_bolt', max: 3, col: '#4FB3FF', line: '타격마다 번개가 튀어 근처 적을 연쇄로 때린다', cur: '연쇄 30% · 반경 150', evoTxt: '연쇄 60% · 3명 · 감전 경직' },
    { id: 'flame', name: '화염 어퍼컷', evo: '지옥불 어퍼컷', icon: 'ic_flame', max: 3, col: '#FF7A2F', line: '3연타 마무리에 불이 붙어 2초간 지진다', cur: '불꽃 30% · 2.0초', evoTxt: '불꽃 55% · 불이 옮겨붙는다' },
    { id: 'giant', name: '거대 주먹', evo: '거인 주먹', icon: 'ic_giant', max: 3, col: '#D08A46', line: '주먹이 커지고 사거리·판정이 늘어난다', cur: '사거리 +22 · 판정 +7%', evoTxt: '사거리 +40 · 판정 +16%' },
    { id: 'shock', name: '충격파', evo: '대재앙 충격파', icon: 'ic_shock', max: 3, col: '#FFFFFF', line: '3연타 마무리에 충격파가 터져 주변을 밀어낸다', cur: '주변 40% · 반경 118', evoTxt: '주변 70% · 반경 190' },
    { id: 'blood', name: '흡혈', evo: '진홍 흡혈', icon: 'ic_blood', max: 3, col: '#E63946', line: '준 피해의 일부를 체력으로 되찾는다', cur: '피해의 6% 회복', evoTxt: '피해의 13% 회복' },
    { id: 'clone', name: '분신', evo: '군단 분신', icon: 'ic_clone', max: 3, col: '#9B6BFF', line: '그림자 분신이 뒤에서 같이 주먹을 뻗는다', cur: '3타마다 55% 피해', evoTxt: '분신 2명 · 85% 피해' },
    { id: 'frost', name: '냉동 스매시', evo: '절대영도', icon: 'ic_frost', max: 3, col: '#7CDFFF', line: '맞은 적의 발과 공격이 느려진다', cur: '이동 -45% · 1.4초', evoTxt: '얼어붙어 2.4초 · 추가 피해' },
    { id: 'iron', name: '강철 피부', evo: '티타늄 피부', icon: 'ic_iron', max: 3, col: '#B9C4D0', line: '단단해져 받는 피해가 줄어든다', cur: '받는 피해 -13%', evoTxt: '받는 피해 -30%' },
    { id: 'frenzy', name: '광폭', evo: '야수 광폭', icon: 'ic_frenzy', max: 3, col: '#FF3B5C', line: '주먹이 빨라진다', cur: '공격 속도 +16%', evoTxt: '공격 속도 +38%' },
    { id: 'focus', name: '집중', evo: '신의 눈', icon: 'ic_focus', max: 3, col: '#FFC93C', line: '급소를 노려 치명타가 잦아진다', cur: '치명타 +13% (피해 ×2.2)', evoTxt: '치명타 +34% · 치명 피해 ×2.6' },
    { id: 'regen', name: '재생', evo: '불사 재생', icon: 'ic_regen', max: 3, col: '#6EE7A0', line: '최대 체력이 늘고 즉시 회복한다', cur: '최대 체력 +18 · 즉시 회복', evoTxt: '최대 체력 +45 · 웨이브마다 8 회복' },
    { id: 'magnet', name: '자석 건틀릿', evo: '중력 건틀릿', icon: 'ic_magnet', max: 3, col: '#FF5A5A', line: '주먹이 적을 끌어당겨 콤보에 붙인다', cur: '반경 180 · 끌어당김 170', evoTxt: '반경 260 · 보스도 끌린다' },
    { id: 'blast', name: '폭발 장갑', evo: '핵폭발 장갑', icon: 'ic_blast', max: 3, col: '#FF8A00', line: '3연타 마무리가 폭발한다', cur: '폭발 45% · 반경 96', evoTxt: '폭발 80% · 반경 150' },
    { id: 'time', name: '시간 왜곡', evo: '시간 정지', icon: 'ic_time', max: 3, col: '#B07BFF', line: '저스트 회피 뒤 세상이 느려진다', cur: '적 이동 -55% · 2.2초', evoTxt: '적 이동 -80% · 3.4초' },
    { id: 'aura', name: '수호 오라', evo: '황금 성역', icon: 'ic_aura', max: 3, col: '#FFD23F', line: '황금 오라가 한 대를 대신 맞아 준다', cur: '1회 방어 · 8초마다', evoTxt: '2회 방어 · 5초마다' },
    { id: 'spin', name: '회전 킥', evo: '태풍 킥', icon: 'ic_spin', max: 3, col: '#FFB84D', line: '마무리가 360도 회전 킥이 되어 사방을 밀어낸다', cur: '360° 60% · 넉백 ×1.6', evoTxt: '360° 100% · 넉백 ×2.2' },
    { id: 'quake', name: '지진 강타', evo: '대지 붕괴', icon: 'ic_quake', max: 3, col: '#C9A227', line: '3연타 마무리가 땅을 갈라 앞으로 균열을 보낸다', cur: '균열 55% · 폭 64', evoTxt: '균열 95% · 폭 110 · 2줄기' },
    { id: 'venom', name: '독 장갑', evo: '역병 장갑', icon: 'ic_venom', max: 3, col: '#8BE04E', line: '주먹에 독이 묻어 맞은 적이 계속 아파한다', cur: '초당 16% · 2.5초', evoTxt: '초당 30% · 죽으면 독 구름' },
    { id: 'thorns', name: '가시 갑옷', evo: '철가시 성채', icon: 'ic_thorns', max: 3, col: '#9AA7B4', line: '맞으면 내 몸의 가시가 상대를 찌른다', cur: '받은 피해의 35% 반사', evoTxt: '반사 80% · 주변에도 튄다' },
    { id: 'static', name: '감전 장판', evo: '뇌전 지대', icon: 'ic_static', max: 3, col: '#5AD7FF', line: '달린 자리에 감전 장판이 남는다', cur: '장판 24% · 2.0초', evoTxt: '장판 45% · 3.2초 · 최대 5개' },
    { id: 'comet', name: '혜성 킥', evo: '유성 낙하', icon: 'ic_comet', max: 3, col: '#FFB800', line: '차징 강타에 혜성이 함께 떨어진다', cur: '혜성 90% · 반경 110', evoTxt: '혜성 160% · 반경 170' },
    { id: 'drum', name: '북 치기', evo: '심판의 북', icon: 'ic_drum', max: 3, col: '#E0A64B', line: '3연타마다 북소리와 함께 주변이 얼어붙는다', cur: '경직 0.35초 · 25%', evoTxt: '경직 0.7초 · 55%' },
    { id: 'twin', name: '쌍둥이 잽', evo: '사중 잽', icon: 'ic_twin', max: 3, col: '#FFF3D6', line: '첫 주먹이 두 번 나간다', cur: '첫 타 2연격', evoTxt: '첫 타 3연격 · 두 번째 타도 2연격' },
    { id: 'hook', name: '사슬 갈고리', evo: '강철 사슬', icon: 'ic_hook', max: 3, col: '#8C96A0', line: '멀리 있는 적을 사슬로 끌어와 주먹을 맞춘다', cur: '3.5초마다 · 25%', evoTxt: '2.2초마다 · 2명 · 50%' },
    { id: 'heat', name: '열기', evo: '용광로', icon: 'ic_heat', max: 3, col: '#FF6A2F', line: '싸우는 동안 주먹이 점점 뜨거워진다', cur: '초당 +1.5% · 최대 25%', evoTxt: '초당 +2.5% · 최대 45%' },
    { id: 'bomb', name: '폭탄 글러브', evo: '지옥불 폭탄', icon: 'ic_bomb', max: 3, col: '#FF8A00', line: '적을 눕히면 그 자리에서 폭발한다', cur: '폭발 55% · 반경 90', evoTxt: '폭발 100% · 반경 150' },
    { id: 'mirror', name: '거울 잔상', evo: '무한 잔상', icon: 'ic_mirror', max: 3, col: '#C08BFF', line: '회피 뒤 잔상이 대신 주먹을 뻗는다', cur: '회피 후 40% 반격', evoTxt: '회피 후 90% · 2회 반격' },
    { id: 'wild', name: '광란 왈츠', evo: '종말의 왈츠', icon: 'ic_wild', max: 3, col: '#FF3B8D', line: '콤보가 10을 넘으면 미쳐 돌아간다 (받는 피해 증가)', cur: '공속 +12% · 피해 -10%', evoTxt: '공속 +30% · 피해 -18%' }
  ];

  D.SKILL_BY = {};
  D.SKILLS.forEach((s) => { D.SKILL_BY[s.id] = s; });

  D.GYM = [
    { id: 'power', name: '주먹 강화', icon: 'ic_giant', max: 6, base: 120, mul: 1.55, step: '+7% 공격력', col: '#E63946' },
    { id: 'vital', name: '체력 단련', icon: 'ic_regen', max: 6, base: 110, mul: 1.5, step: '+9 최대 체력', col: '#6EE7A0' },
    { id: 'speed', name: '풋워크', icon: 'ic_spin', max: 4, base: 150, mul: 1.6, step: '+4% 이동 속도', col: '#22C3E6' },
    { id: 'dash', name: '회피 훈련', icon: 'ic_time', max: 4, base: 170, mul: 1.6, step: '-7% 회피 쿨다운', col: '#B07BFF' },
    { id: 'crit', name: '급소 노리기', icon: 'ic_focus', max: 4, base: 200, mul: 1.65, step: '+3% 치명타', col: '#FFC93C' },
    { id: 'purse', name: '시합 보너스', icon: 'ic_magnet', max: 4, base: 160, mul: 1.6, step: '+12% 코인 획득', col: '#FF8A00' }
  ];

  /* permanent, per-fighter training bought with 훈련 포인트 (runs pay out TP) */
  D.TRAIN = [
    { id: 'hp', name: '체력 단련', icon: 'ic_regen', max: 5, cost: [1, 1, 2, 2, 3], step: '+7 최대 체력', col: '#6EE7A0' },
    { id: 'dmg', name: '주먹 단련', icon: 'ic_giant', max: 5, cost: [1, 1, 2, 2, 3], step: '+3% 공격력', col: '#E63946' },
    { id: 'spd', name: '발놀림 단련', icon: 'ic_spin', max: 5, cost: [1, 1, 2, 2, 3], step: '+2% 이동·공격', col: '#22C3E6' }
  ];

  /* the look a fighter earns from training — glove wraps, trunks stripe, aura */
  D.LOOKS = [
    { lv: 0, glove: '#FFF8E7', trunks: '#2E7BFF', aura: '#FFD23F', title: '루키' },
    { lv: 3, glove: '#FFD23F', trunks: '#E63946', aura: '#FFC93C', title: '유망주' },
    { lv: 6, glove: '#FF8A00', trunks: '#7B4BFF', aura: '#FF9A2F', title: '베테랑' },
    { lv: 9, glove: '#FF3B5C', trunks: '#B3122B', aura: '#FF5A7A', title: '챔피언' },
    { lv: 12, glove: '#8FE3FF', trunks: '#FFC93C', aura: '#8FE3FF', title: '전설' }
  ];

  D.DAILY_MODS = [
    { id: 'crowd', name: '관중의 함성', desc: '이동 속도 +12% · 적도 +8%', col: '#FFC93C' },
    { id: 'glass', name: '유리 바닥', desc: '받는 피해 +25% · 코인 +40%', col: '#7CDFFF' },
    { id: 'double', name: '이중 보스', desc: '보스 체력 -35% · 둘이 나온다', col: '#FF3B5C' },
    { id: 'fire', name: '불타는 링', desc: '9초마다 발밑이 불붙는다 (적도 탄다)', col: '#FF7A2F' },
    { id: 'rush', name: '러시 아워', desc: '적 수 +50% · 공격력 -20%', col: '#9B6BFF' },
    { id: 'iron', name: '철인 시합', desc: '회복 없음 · 최대 체력 +40%', col: '#B9C4D0' },
    { id: 'fast', name: '쾌속', desc: '적의 이동·공격이 20% 빠르다', col: '#22C3E6' },
    { id: 'gold', name: '황금 시합', desc: '코인 2배 · 적 체력 +25%', col: '#FFB800' }
  ];

  D.ACHIEVEMENTS = [
    { id: 'first', name: '첫 링', desc: '첫 시합을 시작했다' },
    { id: 'clear1', name: '뒷골목 정리', desc: '네온 뒷골목 클리어' },
    { id: 'clear2', name: '옥상의 주인', desc: '옥상 헬기장 클리어' },
    { id: 'clear3', name: '케이지의 지배자', desc: '지하 격투 클럽 클리어' },
    { id: 'clear4', name: '부두를 접수', desc: '항구 크레인 부두 클리어' },
    { id: 'clear5', name: '챔피언 등극', desc: '챔피언 콜로세움 클리어' },
    { id: 'allarena', name: '다섯 개의 링', desc: '아레나 5곳 모두 클리어' },
    { id: 'bossjo', name: '바이크는 못 이겨', desc: '아이언 조 격파' },
    { id: 'bossrip', name: '총알도 느리다', desc: '미스 립 격파' },
    { id: 'bossqueen', name: '클럽의 새 주인', desc: '네온 퀸 격파' },
    { id: 'bosscrane', name: '갈고리를 꺾다', desc: '크레인 빅 격파' },
    { id: 'bossking', name: '왕관을 부수다', desc: '골리앗 킹 격파' },
    { id: 'allboss', name: '다섯 보스', desc: '보스 5종 모두 격파' },
    { id: 'just10', name: '저스트의 시작', desc: '저스트 회피 10회' },
    { id: 'just100', name: '읽고 있다', desc: '저스트 회피 100회' },
    { id: 'just300', name: '예언자', desc: '저스트 회피 300회' },
    { id: 'combo20', name: '20연타', desc: '한 번에 20연타' },
    { id: 'combo50', name: '50연타', desc: '한 번에 50연타' },
    { id: 'combo75', name: '75연타', desc: '한 번에 75연타' },
    { id: 'kill100', name: '백 명', desc: '누적 100명 격파' },
    { id: 'kill500', name: '오백 명', desc: '누적 500명 격파' },
    { id: 'kill1000', name: '천 명', desc: '누적 1000명 격파' },
    { id: 'dmg5k', name: '한 방의 무게', desc: '누적 5000 피해' },
    { id: 'dmg20k', name: '파괴 본능', desc: '누적 20000 피해' },
    { id: 'skill8', name: '카드 수집가', desc: '한 판에 스킬 8개' },
    { id: 'skill12', name: '덱 빌더', desc: '한 판에 스킬 12개' },
    { id: 'evo1', name: '첫 진화', desc: '스킬을 처음 진화시켰다' },
    { id: 'evo5', name: '진화의 손', desc: '스킬 5회 진화' },
    { id: 'evoall', name: '완성된 주먹', desc: '한 판에 진화 3종' },
    { id: 'ult1', name: '궁극의 맛', desc: '궁극기를 처음 사용' },
    { id: 'ult20', name: '궁극의 달인', desc: '궁극기 20회' },
    { id: 'allchars', name: '세 명의 주먹', desc: '캐릭터 3명 해금' },
    { id: 'endless10', name: '끝없는 10웨이브', desc: '무한 아레나 10웨이브' },
    { id: 'endless20', name: '끝없는 20웨이브', desc: '무한 아레나 20웨이브' },
    { id: 'gym6', name: '단련의 결실', desc: '체육관 총 6회 훈련' },
    { id: 'gym12', name: '체육관 단골', desc: '체육관 총 12회 훈련' },
    { id: 'tp5', name: '훈련 포인트', desc: '영구 단련 5회' },
    { id: 'tp12', name: '한계 돌파', desc: '영구 단련 12회' },
    { id: 'look', name: '새 옷', desc: '단련으로 파이터 외형이 바뀌었다' },
    { id: 'nohit', name: '맞지 않는 주먹', desc: '피해 없이 아레나 클리어' },
    { id: 'daily', name: '오늘의 시합', desc: '오늘의 시합을 완료' },
    { id: 'daily5', name: '오늘도 링 위', desc: '오늘의 시합 5일' },
    { id: 'codex40', name: '도감 박사', desc: '도감 40종 발견' },
    { id: 'codexall', name: '박물관', desc: '도감 55종 발견' }
  ];

  D.CODEX = [];
  D.CHARS.forEach((c) => D.CODEX.push({ cat: '파이터', id: 'c_' + c.id, name: c.name, sub: c.tag, img: c.port, desc: c.blurb + ' · ' + c.passive.name + ': ' + c.passive.desc }));
  Object.keys(D.ENEMIES).forEach((k) => D.CODEX.push({ cat: '적', id: 'e_' + k, name: D.ENEMIES[k].name, sub: 'HP ' + D.ENEMIES[k].hp, img: 'e_' + k, desc: enemyBlurb(k) }));
  Object.keys(D.BOSSES).forEach((k) => D.CODEX.push({ cat: '보스', id: 'b_' + k, name: D.BOSSES[k].name, sub: D.BOSSES[k].title, img: D.BOSSES[k].icon, desc: bossBlurb(k) }));
  D.SKILLS.forEach((s) => D.CODEX.push({ cat: '스킬', id: 's_' + s.id, name: s.name, sub: s.cur, img: s.icon, desc: s.line }));
  D.SKILLS.forEach((s) => D.CODEX.push({ cat: '진화', id: 'v_' + s.id, name: s.evo, sub: s.evotxt || s.evoTxt, img: s.icon, desc: s.name + '을 3번 고르면 진화한다. ' + (s.evoTxt || '') }));
  D.ARENAS.forEach((a) => D.CODEX.push({ cat: '아레나', id: 'a_' + a.id, name: a.name, sub: a.en, img: a.bg, desc: a.sub }));

  function enemyBlurb(k) {
    return {
      thug: '어디서나 나오는 기본 깡패. 느린 훅을 던지니 오른쪽으로 돌면 빈틈이 크다.',
      shield: '쓰레기통 뚜껑으로 정면을 막는다. 차징 강타나 저스트 회피 반격만이 뚫는다.',
      runner: '멀리서 자세를 잡고 곧장 달려든다. 예고선이 곧 길이다 — 옆으로 피하면 된다.',
      bomber: '바닥에 붉은 원을 찍고 폭탄을 던진다. 원 밖으로 나가면 아무 일도 없다.',
      brute: '느리지만 넓게 내리친다. 한 번 휘두르면 한참 쉬니 그때 몰아쳐라.',
      drone: '떠서 레이저를 겨눈 뒤 두 발씩 쏜다. 레이저가 붉어지면 이미 늦다.'
    }[k] || '';
  }
  function bossBlurb(k) {
    return {
      jo: '바이크로 링을 가로지른다. 붉은 차선이 보이면 그 자리를 비워라. 절반에서 2페이즈, 두 번 달린다.',
      rip: '부채꼴 사격과 백스텝 연사. 총구 레이저가 모이는 순간이 저스트 회피 타이밍이다. 2페이즈에는 탄이 두 배.',
      queen: '사슬 채찍을 크게 휘두르고 네온 구슬을 사방으로 터뜨린다. 2페이즈에는 링을 순간이동하며 채찍이 두 줄기.',
      crane: '크레인 갈고리를 내리꽂고 컨테이너를 던진다. 착지 지점은 늘 예고된다. 2페이즈에는 갈고리가 두 개.',
      king: '지면 강타와 직선 주먹. 충격파는 링 가장자리까지 퍼지니 옆으로 흘려라. 2페이즈에는 세 겹으로 온다.'
    }[k] || '';
  }

  D.COMIC_WORDS = ['POW!', 'BAM!', 'WHAM!', 'BOOM!', 'CRASH!', 'SMACK!', 'THUD!', 'KAPOW!'];
  D.JUST_WORDS = ['JUST!', 'PERFECT!', 'COOL!', 'NICE!'];

  window.CR = window.CR || {};
  CR.D = D;
})();
