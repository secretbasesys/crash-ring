/* CRASH RING — data tables */
(function () {
  const D = {};

  D.VERSION = '1.1.0';

  D.CHARS = [
    {
      id: 'blaze', name: '블레이즈', en: 'BLAZE', tag: '주먹 파이터',
      blurb: '빠른 3연타와 균형 잡힌 체력. 처음 잡기 좋은 올라운더.',
      hp: 112, speed: 254, dmg: [11, 12, 21], reach: 64, atkSpeed: 1.0,
      crit: 0.06, dashCd: 0.60, dashDist: 152, takeMul: 1.0, kbMul: 1.0,
      col: '#E63946', aura: '#FF6A3D', fist: '#FFC93C',
      full: 'blaze_full', port: 'blaze_port'
    },
    {
      id: 'volt', name: '볼트', en: 'VOLT', tag: '번개 스케이터',
      blurb: '가장 빠른 발과 짧은 회피 쿨다운. 얇은 체력을 손맛으로 메운다.',
      hp: 92, speed: 308, dmg: [9, 10, 18], reach: 60, atkSpeed: 1.12,
      crit: 0.10, dashCd: 0.46, dashDist: 188, takeMul: 1.06, kbMul: 0.95,
      col: '#22C3E6', aura: '#5AE0FF', fist: '#FFE45E',
      full: 'volt_full', port: 'volt_port'
    },
    {
      id: 'tank', name: '탱크', en: 'TANK', tag: '철갑 곰',
      blurb: '느리지만 단단하고 한 방이 무겁다. 방패병을 정면으로 부순다.',
      hp: 154, speed: 212, dmg: [15, 16, 29], reach: 74, atkSpeed: 0.86,
      crit: 0.04, dashCd: 0.72, dashDist: 128, takeMul: 0.84, kbMul: 1.25,
      col: '#C98B3E', aura: '#FFB347', fist: '#FFD98A',
      full: 'tank_full', port: 'tank_port'
    }
  ];

  D.ENEMIES = {
    thug: { name: '깡패', hp: 34, r: 21, h: 104, speed: 112, dmg: 8, tele: 0.55, cd: 1.5, reach: 58, arc: 1.25, coin: 3, kb: 1 },
    shield: { name: '방패병', hp: 54, r: 23, h: 108, speed: 82, dmg: 11, tele: 0.72, cd: 1.9, reach: 62, arc: 1.0, guard: true, coin: 5, kb: 0.6 },
    runner: { name: '칼잡이', hp: 26, r: 18, h: 98, speed: 156, dmg: 7, tele: 0.78, cd: 1.6, reach: 46, arc: 0.9, dash: 430, coin: 3, kb: 1 },
    bomber: { name: '폭탄병', hp: 28, r: 19, h: 100, speed: 94, dmg: 12, tele: 0.95, cd: 2.2, range: 300, coin: 4, kb: 1 },
    brute: { name: '덩치', hp: 98, r: 29, h: 138, speed: 84, dmg: 16, tele: 0.88, cd: 2.0, reach: 98, arc: 2.6, coin: 8, kb: 0.35 },
    drone: { name: '드론', hp: 22, r: 17, h: 76, speed: 126, dmg: 6, tele: 0.80, cd: 1.9, range: 320, coin: 4, kb: 1.4, fly: true }
  };

  D.BOSSES = {
    jo: { name: '아이언 조', en: 'IRON JO', title: '바이크 두목', hp: 400, r: 40, h: 186, speed: 118, col: '#8EF0A0', coin: 70, icon: 'boss_jo' },
    rip: { name: '미스 립', en: 'MISS RIP', title: '쌍권총 사수', hp: 370, r: 34, h: 178, speed: 150, col: '#FF7BD5', coin: 80, icon: 'boss_rip' },
    king: { name: '골리앗 킹', en: 'GOLIATH KING', title: '무패 챔피언', hp: 560, r: 44, h: 214, speed: 104, col: '#FFD23F', coin: 110, icon: 'boss_king' }
  };

  D.ARENAS = [
    {
      id: 'alley', name: '네온 뒷골목', en: 'NEON ALLEY', bg: 'bg_alley', vista: 'vista_alley',
      tint: '#FF2FA0', ink: '#2A0E24', waves: 4, boss: 'jo',
      sub: '비에 젖은 아스팔트, 깨진 네온 간판. 첫 무대.',
      enemyMix: [['thug', 4], ['thug', 3, 'shield', 1], ['thug', 2, 'runner', 2, 'bomber', 1], ['brute', 1, 'thug', 3, 'shield', 1]]
    },
    {
      id: 'roof', name: '옥상 헬기장', en: 'ROOFTOP HELIPAD', bg: 'bg_roof', vista: 'vista_roof',
      tint: '#3FA9FF', ink: '#0C1B2A', waves: 4, boss: 'rip', hpMul: 1.22,
      sub: '바람 부는 옥상. 발밑이 떨어져도 링은 계속된다.',
      enemyMix: [['thug', 5, 'runner', 2], ['shield', 3, 'drone', 2, 'bomber', 1], ['brute', 1, 'thug', 3, 'drone', 2, 'runner', 1], ['runner', 3, 'bomber', 2, 'brute', 1, 'shield', 1]]
    },
    {
      id: 'ring', name: '챔피언 콜로세움', en: 'CHAMPION COLOSSEUM', bg: 'bg_ring', vista: 'vista_ring',
      tint: '#FFC93C', ink: '#2A1206', waves: 4, boss: 'king',
      sub: '관중이 내려다보는 마지막 링. 챔피언이 기다린다.',
      enemyMix: [['thug', 4, 'shield', 1], ['brute', 1, 'shield', 1, 'runner', 2], ['drone', 2, 'bomber', 2, 'thug', 2], ['brute', 2, 'runner', 2, 'shield', 1]]
    }
  ];

  /* 16 comic skill cards. `max` stacks. every card shows real numbers. */
  D.SKILLS = [
    { id: 'bolt', name: '번개 너클', icon: 'ic_bolt', max: 4, col: '#4FB3FF', line: '타격마다 번개가 튀어 근처 적에게 40% 피해', cur: '연쇄 40% · 반경 150 · 대상 2' },
    { id: 'flame', name: '화염 어퍼컷', icon: 'ic_flame', max: 3, col: '#FF7A2F', line: '3연타 마무리에 불이 붙어 2초간 지진다', cur: '불꽃 피해 40% · 2.0초' },
    { id: 'giant', name: '거대 주먹', icon: 'ic_giant', max: 3, col: '#D08A46', line: '주먹이 커지고 사거리·판정이 늘어난다', cur: '사거리 +26 · 판정 +18%' },
    { id: 'shock', name: '충격파', icon: 'ic_shock', max: 3, col: '#FFFFFF', line: '3연타 마무리에 충격파가 터져 주변을 밀어낸다', cur: '주변 피해 45% · 반경 118' },
    { id: 'blood', name: '흡혈', icon: 'ic_blood', max: 3, col: '#E63946', line: '준 피해의 일부를 체력으로 되찾는다', cur: '피해의 7% 회복' },
    { id: 'clone', name: '분신', icon: 'ic_clone', max: 2, col: '#9B6BFF', line: '그림자 분신이 뒤에서 같이 주먹을 뻗는다', cur: '3타마다 분신 60% 피해' },
    { id: 'frost', name: '냉동 스매시', icon: 'ic_frost', max: 3, col: '#7CDFFF', line: '맞은 적의 발과 공격이 느려진다', cur: '이동 -45% · 공속 -30% · 1.6초' },
    { id: 'iron', name: '강철 피부', icon: 'ic_iron', max: 3, col: '#B9C4D0', line: '단단해져 받는 피해가 줄어든다', cur: '받는 피해 -16%' },
    { id: 'frenzy', name: '광폭', icon: 'ic_frenzy', max: 3, col: '#FF3B5C', line: '주먹이 빨라진다', cur: '공격 속도 +20%' },
    { id: 'focus', name: '집중', icon: 'ic_focus', max: 3, col: '#FFC93C', line: '급소를 노려 치명타가 잦아진다', cur: '치명타 +16% (피해 ×2.2)' },
    { id: 'regen', name: '재생', icon: 'ic_regen', max: 3, col: '#6EE7A0', line: '최대 체력이 늘고 즉시 회복한다', cur: '최대 체력 +22 · 즉시 22 회복' },
    { id: 'magnet', name: '자석 건틀릿', icon: 'ic_magnet', max: 2, col: '#FF5A5A', line: '주먹이 적을 끌어당겨 콤보에 붙인다', cur: '반경 190 · 끌어당김 210' },
    { id: 'blast', name: '폭발 장갑', icon: 'ic_blast', max: 3, col: '#FF8A00', line: '3연타 마무리가 폭발한다', cur: '폭발 60% · 반경 96' },
    { id: 'time', name: '시간 왜곡', icon: 'ic_time', max: 2, col: '#B07BFF', line: '저스트 회피 뒤 세상이 느려진다', cur: '적 이동 -55% · 2.4초' },
    { id: 'aura', name: '수호 오라', icon: 'ic_aura', max: 2, col: '#FFD23F', line: '황금 오라가 한 대를 대신 맞아 준다', cur: '1회 방어 · 8초마다 재충전' },
    { id: 'spin', name: '회전 킥', icon: 'ic_spin', max: 2, col: '#FFB84D', line: '마무리가 360도 회전 킥이 되어 사방을 밀어낸다', cur: '360° 피해 70% · 넉백 ×1.6' }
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
    { id: 'clear3', name: '챔피언 등극', desc: '챔피언 콜로세움 클리어' },
    { id: 'bossjo', name: '바이크는 못 이겨', desc: '아이언 조 격파' },
    { id: 'bossrip', name: '총알도 느리다', desc: '미스 립 격파' },
    { id: 'bossking', name: '왕관을 부수다', desc: '골리앗 킹 격파' },
    { id: 'just10', name: '저스트의 시작', desc: '저스트 회피 10회' },
    { id: 'just100', name: '읽고 있다', desc: '저스트 회피 100회' },
    { id: 'combo20', name: '20연타', desc: '한 번에 20연타' },
    { id: 'combo50', name: '50연타', desc: '한 번에 50연타' },
    { id: 'kill100', name: '백 명', desc: '누적 100명 격파' },
    { id: 'kill500', name: '오백 명', desc: '누적 500명 격파' },
    { id: 'skill8', name: '카드 수집가', desc: '한 판에 스킬 8개' },
    { id: 'allchars', name: '세 명의 주먹', desc: '캐릭터 3명 해금' },
    { id: 'endless10', name: '끝없는 10웨이브', desc: '무한 아레나 10웨이브' },
    { id: 'endless20', name: '끝없는 20웨이브', desc: '무한 아레나 20웨이브' },
    { id: 'gym6', name: '단련의 결실', desc: '체육관 총 6회 훈련' },
    { id: 'daily', name: '오늘의 시합', desc: '오늘의 시합을 완료' },
    { id: 'codex30', name: '도감 박사', desc: '도감 30종 발견' }
  ];

  D.CODEX = [];
  D.CHARS.forEach((c) => D.CODEX.push({ cat: '파이터', id: 'c_' + c.id, name: c.name, sub: c.tag, img: c.port, desc: c.blurb }));
  Object.keys(D.ENEMIES).forEach((k) => D.CODEX.push({ cat: '적', id: 'e_' + k, name: D.ENEMIES[k].name, sub: 'HP ' + D.ENEMIES[k].hp, img: 'e_' + k, desc: enemyBlurb(k) }));
  Object.keys(D.BOSSES).forEach((k) => D.CODEX.push({ cat: '보스', id: 'b_' + k, name: D.BOSSES[k].name, sub: D.BOSSES[k].title, img: D.BOSSES[k].icon, desc: bossBlurb(k) }));
  D.SKILLS.forEach((s) => D.CODEX.push({ cat: '스킬', id: 's_' + s.id, name: s.name, sub: s.cur, img: s.icon, desc: s.line }));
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
      jo: '바이크로 링을 가로지른다. 붉은 차선이 보이면 그 자리를 비워라. 체력 절반에서 두 번 달린다.',
      rip: '부채꼴 사격과 백스텝 연사. 총구 레이저가 모이는 순간이 저스트 회피 타이밍이다.',
      king: '지면 강타와 직선 주먹. 충격파는 링 가장자리까지 퍼지니 옆으로 흘려라.'
    }[k] || '';
  }

  D.COMIC_WORDS = ['POW!', 'BAM!', 'WHAM!', 'BOOM!', 'CRASH!', 'SMACK!', 'THUD!', 'KAPOW!'];
  D.JUST_WORDS = ['JUST!', 'PERFECT!', 'COOL!', 'NICE!'];

  window.CR = window.CR || {};
  CR.D = D;
})();
