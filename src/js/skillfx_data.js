// 《벨라노어 연대기 (VELLANOR)》 v0.2.9 — 스킬별 고유 VFX · SFX 정의 (VFX 전면 화려화)
//  · 47개 스킬(플레이어 5직업 + 상위직업 + 적) 각각에 이름·컨셉에 맞는 전용 이펙트 레시피와 전용 효과음 레이어를 1:1로 정의한다.
//  · v0.2.9: 다층 프리미티브(검기 파동·콤보·폭발·얼음 결정·서리·낙뢰·전격 아크·마법진·상승 기둥·오라 펄스·별가루·불티·낙엽·그을림)로
//    근접/화염/빙결/번개/마법진·광역/치유·버프 계열을 전면 재구성. WebGL(scene.js) · Canvas2D(fallback2d.js) 양쪽에서 동일 재생.
//
// ── VFX 스텝 형식 (skillfx.js 러너가 장면(WebGL scene / Canvas2D fallback)의 fx* 프리미티브로 실행) ──
//   기존(1~14): ring | burst | flash | slash | streak | proj | beam | pillar | rune | aura | rain | drain | wave | bolt
//   신규(v0.2.9): swordwave | combo | fireball | shards | frost | mist | lightning | arc | scorch | circle | pulse | sparkle | embers | leaves
//   공통: at ('c' 시전자 | 't' 대상 | 'all' 대상 전원 | 'last' 마지막 대상), delay(ms), dur(ms), c1/c2(색)
//   최상위: lunge(근접 돌진), await(시전 연출 후 대기 ms), hitstop(명중 순간 정지 ms), shake{amp,ms},
//           hits[](명중 시 피격자 타일에 적용할 스텝 — onActHit), vfx/sfx(리포트용 설명)
//   SFX 레이어(오디오는 v0.2.7 그대로 유지 — v0.2.9 에서 변경 없음): tone/noise/arp/bell/pluck/thump/shimmer

export const SKILL_FX = {
  "slash": {
    "name": "베기",
    "lunge": true,
    "await": 300,
    "hitstop": 50,
    "shake": {
      "amp": 0.045,
      "ms": 160
    },
    "steps": [
      {
        "k": "swordwave",
        "at": "t",
        "from": "c",
        "to": "t",
        "size": 1.15,
        "dur": 240,
        "c1": "#DCEBFF",
        "c2": "#FFFFFF"
      },
      {
        "k": "slash",
        "at": "t",
        "c1": "#DCEBFF",
        "c2": "#FFFFFF",
        "angle": -0.55,
        "scale": 1.65,
        "dur": 220,
        "delay": 90
      },
      {
        "k": "slash",
        "at": "t",
        "c1": "#9ED0FF",
        "c2": "#EAF6FF",
        "angle": 0.65,
        "scale": 1.4,
        "dur": 240,
        "delay": 145
      },
      {
        "k": "combo",
        "at": "t",
        "hits": 2,
        "c1": "#DCEBFF",
        "c2": "#FFFFFF",
        "scale": 1.2,
        "dur": 200,
        "delay": 110
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#EAF6FF",
        "c2": "#FFFFFF",
        "size": 1.3,
        "dur": 200,
        "delay": 110
      },
      {
        "k": "burst",
        "at": "t",
        "n": 10,
        "speed": 2.4,
        "up": 0.9,
        "size": 0.2,
        "dur": 360,
        "delay": 120,
        "c1": "#DCEBFF",
        "c2": "#FFFFFF"
      },
      {
        "k": "sparkle",
        "at": "t",
        "n": 6,
        "r": 0.5,
        "c1": "#DCEBFF",
        "c2": "#FFFFFF",
        "dur": 420,
        "delay": 130
      }
    ],
    "hits": [
      {
        "k": "slash",
        "at": "t",
        "c1": "#FFFFFF",
        "c2": "#FFFFFF",
        "angle": 0.2,
        "scale": 0.95,
        "dur": 150
      },
      {
        "k": "burst",
        "at": "t",
        "n": 8,
        "speed": 2.2,
        "up": 0.7,
        "size": 0.18,
        "dur": 300,
        "c1": "#EAF6FF",
        "c2": "#DCEBFF"
      },
      {
        "k": "sparkle",
        "at": "t",
        "n": 4,
        "r": 0.5,
        "c1": "#FFFFFF",
        "c2": "#DCEBFF",
        "dur": 340
      }
    ],
    "vfx": "쌍검기(검기 파동)가 날아가 적중 시 ×자 2연 참격 + 연속 타격 스파크 + 잔광·별 반짝임",
    "sfx": {
      "cast": [
        [
          "noise",
          "highpass",
          3200,
          5200,
          0.9,
          0.1,
          0.085,
          0
        ],
        [
          "tone",
          "sawtooth",
          1300,
          700,
          0.09,
          0.05,
          0,
          0.008
        ],
        [
          "tone",
          "sine",
          2400,
          1800,
          0.06,
          0.035,
          0.02,
          0.008
        ]
      ],
      "hit": [
        [
          "noise",
          "bandpass",
          2600,
          0,
          1.2,
          0.06,
          0.1,
          0
        ],
        [
          "tone",
          "triangle",
          320,
          180,
          0.07,
          0.07,
          0,
          0.008
        ]
      ]
    }
  },
  "shield_bash": {
    "name": "방패 밀치기",
    "lunge": true,
    "await": 300,
    "hitstop": 65,
    "shake": {
      "amp": 0.06,
      "ms": 200
    },
    "steps": [
      {
        "k": "wave",
        "at": "c",
        "kind": "chevron",
        "dir": "c2t",
        "r1": 1.55,
        "dur": 300,
        "c1": "#FFE9A8",
        "c2": "#FFFFFF"
      },
      {
        "k": "circle",
        "at": "c",
        "glyph": "hex",
        "r": 0.55,
        "dur": 380,
        "c1": "#FFD45C",
        "c2": "#FFF3C4"
      },
      {
        "k": "ring",
        "at": "t",
        "c1": "#FFD45C",
        "c2": "#FFF3C4",
        "r0": 0.4,
        "r1": 1.4,
        "dur": 400,
        "delay": 50
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#FFF3C4",
        "c2": "#FFFFFF",
        "size": 1.9,
        "dur": 220,
        "delay": 55
      },
      {
        "k": "combo",
        "at": "t",
        "hits": 1,
        "c1": "#FFE9A8",
        "c2": "#FFFFFF",
        "scale": 1.5,
        "dur": 200,
        "angle": 1.57,
        "delay": 55
      },
      {
        "k": "burst",
        "at": "t",
        "n": 16,
        "speed": 2.8,
        "up": 1,
        "size": 0.24,
        "dur": 400,
        "delay": 55,
        "c1": "#FFD45C",
        "c2": "#DCEBFF"
      },
      {
        "k": "pulse",
        "at": "t",
        "r": 1.15,
        "height": 1.6,
        "dur": 440,
        "c1": "#FFD45C",
        "c2": "#FFF3C4",
        "delay": 40
      }
    ],
    "hits": [
      {
        "k": "burst",
        "at": "t",
        "n": 10,
        "speed": 2.4,
        "up": 0.8,
        "size": 0.2,
        "dur": 300,
        "c1": "#FFF3C4",
        "c2": "#FFD45C"
      },
      {
        "k": "slash",
        "at": "t",
        "c1": "#FFFFFF",
        "c2": "#FFFFFF",
        "angle": 1.57,
        "scale": 0.95,
        "dur": 140
      },
      {
        "k": "sparkle",
        "at": "t",
        "n": 4,
        "r": 0.5,
        "c1": "#FFF3C4",
        "c2": "#FFFFFF",
        "dur": 320
      }
    ],
    "vfx": "금빛 방패 충격파(셰브런) + 수호 룬 + 대상 충격 고리·별섬광·상승 여파 기둥",
    "sfx": {
      "cast": [
        [
          "thump",
          110,
          48,
          0.18,
          0.14,
          0.02
        ],
        [
          "noise",
          "lowpass",
          900,
          300,
          0.8,
          0.12,
          0.1,
          0
        ],
        [
          "tone",
          "triangle",
          180,
          90,
          0.12,
          0.07,
          0.01,
          0.008
        ]
      ],
      "hit": [
        [
          "noise",
          "bandpass",
          1100,
          500,
          1.1,
          0.07,
          0.1,
          0
        ],
        [
          "tone",
          "square",
          140,
          60,
          0.08,
          0.05,
          0,
          0.008
        ]
      ]
    }
  },
  "guard_stance": {
    "name": "수호 태세",
    "lunge": false,
    "await": 260,
    "steps": [
      {
        "k": "circle",
        "at": "c",
        "glyph": "hex",
        "r": 0.9,
        "dur": 820,
        "c1": "#FFD45C",
        "c2": "#9ED0FF"
      },
      {
        "k": "ring",
        "at": "c",
        "c1": "#FFD45C",
        "c2": "#9ED0FF",
        "r0": 0.4,
        "r1": 1.35,
        "dur": 520
      },
      {
        "k": "pulse",
        "at": "c",
        "r": 1.2,
        "height": 2.2,
        "dur": 660,
        "c1": "#FFD45C",
        "c2": "#9ED0FF"
      },
      {
        "k": "pillar",
        "at": "c",
        "width": 0.65,
        "height": 2.2,
        "dur": 560,
        "c1": "#FFD45C",
        "c2": "#FFF3C4",
        "delay": 40
      },
      {
        "k": "aura",
        "at": "c",
        "n": 16,
        "r": 0.62,
        "height": 1.7,
        "dur": 680,
        "mode": "rise",
        "c1": "#FFD45C",
        "c2": "#9ED0FF",
        "delay": 30
      },
      {
        "k": "flash",
        "at": "c",
        "c1": "#FFD45C",
        "c2": "#FFF3C4",
        "size": 1.4,
        "dur": 300,
        "delay": 60
      },
      {
        "k": "sparkle",
        "at": "c",
        "n": 10,
        "r": 0.5,
        "c1": "#FFE27A",
        "c2": "#9ED0FF",
        "dur": 720,
        "delay": 60
      }
    ],
    "hits": [],
    "vfx": "금빛 육각 수호 마법진(2중 회전) + 상승 수호 기둥·오라 펄스 + 금·청 기운·별가루",
    "sfx": {
      "cast": [
        [
          "arp",
          "triangle",
          [
            196,
            246.9,
            293.7
          ],
          0.045,
          0.3,
          0.06,
          0
        ],
        [
          "tone",
          "sine",
          98,
          0,
          0.4,
          0.08,
          0,
          0.008
        ],
        [
          "bell",
          783.9,
          0.5,
          0.05,
          0.12
        ],
        [
          "noise",
          "lowpass",
          400,
          900,
          0.7,
          0.3,
          0.04,
          0.05
        ]
      ]
    }
  },
  "holy_slash": {
    "name": "이단 베기",
    "lunge": true,
    "await": 310,
    "hitstop": 65,
    "shake": {
      "amp": 0.05,
      "ms": 180
    },
    "steps": [
      {
        "k": "circle",
        "at": "c",
        "glyph": "tri",
        "r": 0.7,
        "dur": 480,
        "c1": "#FFD45C",
        "c2": "#FFFFFF"
      },
      {
        "k": "swordwave",
        "at": "t",
        "from": "c",
        "to": "t",
        "size": 1.5,
        "dur": 250,
        "c1": "#FFD45C",
        "c2": "#FFFFFF"
      },
      {
        "k": "slash",
        "at": "t",
        "c1": "#FFD45C",
        "c2": "#FFFFFF",
        "angle": -0.5,
        "scale": 1.9,
        "dur": 240,
        "delay": 100
      },
      {
        "k": "combo",
        "at": "t",
        "hits": 2,
        "c1": "#FFD45C",
        "c2": "#FFF3C4",
        "scale": 1.5,
        "dur": 220,
        "delay": 120
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#FFE27A",
        "c2": "#FFFFFF",
        "size": 2.3,
        "dur": 260,
        "delay": 115
      },
      {
        "k": "burst",
        "at": "t",
        "n": 18,
        "speed": 2,
        "up": 1.7,
        "size": 0.25,
        "dur": 480,
        "mode": "fountain",
        "delay": 115,
        "c1": "#FFD45C",
        "c2": "#FFF3C4"
      },
      {
        "k": "ring",
        "at": "t",
        "c1": "#FFD45C",
        "c2": "#FFFFFF",
        "r0": 0.4,
        "r1": 1.45,
        "dur": 400,
        "delay": 120
      },
      {
        "k": "pulse",
        "at": "t",
        "r": 1.2,
        "height": 2,
        "dur": 480,
        "c1": "#FFD45C",
        "c2": "#FFE27A",
        "delay": 110
      },
      {
        "k": "sparkle",
        "at": "t",
        "n": 10,
        "r": 0.5,
        "c1": "#FFE27A",
        "c2": "#FFFFFF",
        "dur": 560,
        "delay": 120
      }
    ],
    "hits": [
      {
        "k": "burst",
        "at": "t",
        "n": 10,
        "speed": 2.2,
        "up": 1.2,
        "size": 0.2,
        "dur": 300,
        "c1": "#FFF3C4",
        "c2": "#FFD45C"
      },
      {
        "k": "slash",
        "at": "t",
        "c1": "#FFFFFF",
        "c2": "#FFFFFF",
        "angle": -0.3,
        "scale": 1.05,
        "dur": 140
      },
      {
        "k": "sparkle",
        "at": "t",
        "n": 4,
        "r": 0.5,
        "c1": "#FFF3C4",
        "c2": "#FFFFFF",
        "dur": 340
      }
    ],
    "vfx": "성광 마법진 + 금빛 검기 파동 + 대형 2연 참격 + 솟는 성광 입자·상승 빛기둥",
    "sfx": {
      "cast": [
        [
          "arp",
          "sine",
          [
            659.3,
            784,
            987.8,
            1318.5
          ],
          0.035,
          0.26,
          0.055,
          0
        ],
        [
          "noise",
          "highpass",
          4200,
          6200,
          0.8,
          0.12,
          0.07,
          0
        ],
        [
          "bell",
          1568,
          0.4,
          0.05,
          0.14
        ]
      ],
      "hit": [
        [
          "bell",
          1318.5,
          0.22,
          0.06,
          0
        ],
        [
          "noise",
          "bandpass",
          3000,
          0,
          1.4,
          0.05,
          0.08,
          0
        ]
      ]
    }
  },
  "provoke": {
    "name": "도발",
    "lunge": false,
    "await": 280,
    "steps": [
      {
        "k": "circle",
        "at": "t",
        "glyph": "tri",
        "r": 0.85,
        "dur": 600,
        "c1": "#FF7A4A",
        "c2": "#FFD45C"
      },
      {
        "k": "wave",
        "at": "t",
        "kind": "rings",
        "c1": "#FF5A3C",
        "c2": "#FFD45C",
        "r1": 1.55,
        "dur": 460
      },
      {
        "k": "wave",
        "at": "t",
        "kind": "pulse",
        "c1": "#FF7A4A",
        "c2": "#FFFFFF",
        "r1": 1.1,
        "dur": 380,
        "delay": 80
      },
      {
        "k": "ring",
        "at": "t",
        "c1": "#FF5A3C",
        "c2": "#FFD45C",
        "r0": 0.4,
        "r1": 1.35,
        "dur": 420,
        "delay": 30
      },
      {
        "k": "burst",
        "at": "t",
        "n": 14,
        "speed": 2.2,
        "up": 1.2,
        "size": 0.24,
        "dur": 420,
        "delay": 30,
        "c1": "#FF5A3C",
        "c2": "#FFB15C"
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#FF6A4A",
        "c2": "#FFD45C",
        "size": 1.6,
        "dur": 220,
        "delay": 25
      },
      {
        "k": "wave",
        "at": "t",
        "kind": "chevron",
        "dir": "t2c",
        "r1": 1.35,
        "dur": 320,
        "c1": "#FF9A4A",
        "c2": "#FFD45C",
        "delay": 110
      },
      {
        "k": "embers",
        "at": "t",
        "n": 10,
        "r": 0.5,
        "height": 1.4,
        "dur": 700,
        "c1": "#FF5A3C",
        "c2": "#FFB15C",
        "delay": 60
      }
    ],
    "hits": [],
    "vfx": "적색 도발 마법진 + 이중 파문 고리 + 시전자를 향해 꺾이는 화살표 + 불티·충격 섬광",
    "sfx": {
      "cast": [
        [
          "tone",
          "sawtooth",
          196,
          262,
          0.12,
          0.08,
          0,
          0.008
        ],
        [
          "tone",
          "sawtooth",
          262,
          330,
          0.14,
          0.08,
          0.11,
          0.008
        ],
        [
          "noise",
          "bandpass",
          700,
          420,
          1,
          0.22,
          0.07,
          0.02
        ],
        [
          "thump",
          90,
          60,
          0.12,
          0.06,
          0.02
        ]
      ]
    }
  },
  "heal_prayer": {
    "name": "치유의 기도",
    "lunge": false,
    "await": 280,
    "steps": [
      {
        "k": "circle",
        "at": "t",
        "glyph": "star",
        "r": 0.9,
        "dur": 780,
        "c1": "#FFE9A8",
        "c2": "#7BF29A"
      },
      {
        "k": "pillar",
        "at": "t",
        "width": 0.8,
        "height": 2.7,
        "dur": 640,
        "c1": "#FFE9A8",
        "c2": "#FFFFFF"
      },
      {
        "k": "pulse",
        "at": "t",
        "r": 1.15,
        "height": 2.5,
        "dur": 740,
        "c1": "#FFE9A8",
        "c2": "#7BF29A",
        "leaves": true
      },
      {
        "k": "ring",
        "at": "t",
        "c1": "#FFD45C",
        "c2": "#7BF29A",
        "r0": 0.4,
        "r1": 1.2,
        "dur": 500
      },
      {
        "k": "aura",
        "at": "t",
        "n": 18,
        "r": 0.58,
        "height": 1.7,
        "dur": 740,
        "mode": "rise",
        "c1": "#FFE9A8",
        "c2": "#7BF29A",
        "delay": 30
      },
      {
        "k": "rain",
        "at": "t",
        "n": 10,
        "r": 0.62,
        "dur": 600,
        "kind": "plus",
        "c1": "#FFE27A",
        "c2": "#FFFFFF",
        "delay": 60
      },
      {
        "k": "sparkle",
        "at": "t",
        "n": 12,
        "r": 0.55,
        "c1": "#FFF3C4",
        "c2": "#7BF29A",
        "dur": 760,
        "delay": 60
      }
    ],
    "hits": [],
    "vfx": "금빛 별 마법진 + 상승 치유 빛기둥·오라 펄스(초록 잎사귀) + 쏟아지는 십자 성광·별가루",
    "sfx": {
      "cast": [
        [
          "arp",
          "sine",
          [
            523.3,
            659.3,
            784,
            1046.5
          ],
          0.07,
          0.3,
          0.06,
          0
        ],
        [
          "tone",
          "triangle",
          261.6,
          0,
          0.5,
          0.05,
          0.05,
          0.008
        ],
        [
          "bell",
          1046.5,
          0.5,
          0.04,
          0.24
        ]
      ]
    }
  },
  "light_bolt": {
    "name": "빛의 화살",
    "lunge": false,
    "await": 300,
    "hitstop": 45,
    "shake": {
      "amp": 0.04,
      "ms": 140
    },
    "steps": [
      {
        "k": "circle",
        "at": "c",
        "glyph": "star",
        "r": 0.62,
        "dur": 460,
        "c1": "#FFE27A",
        "c2": "#FFFFFF"
      },
      {
        "k": "ring",
        "at": "c",
        "c1": "#FFE27A",
        "c2": "#FFFFFF",
        "r0": 0.35,
        "r1": 1.1,
        "dur": 360,
        "delay": 10
      },
      {
        "k": "proj",
        "at": "t",
        "from": "c",
        "to": "t",
        "kind": "light",
        "size": 0.62,
        "dur": 270,
        "arc": 0.55,
        "trail": true,
        "c1": "#FFE27A",
        "c2": "#FFFFFF"
      },
      {
        "k": "arc",
        "at": "t",
        "from": "c",
        "to": "t",
        "n": 2,
        "width": 0.14,
        "dur": 230,
        "c1": "#FFE27A",
        "c2": "#FFFFFF",
        "delay": 110
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#FFE27A",
        "c2": "#FFFFFF",
        "size": 2.3,
        "dur": 260,
        "delay": 210
      },
      {
        "k": "ring",
        "at": "t",
        "c1": "#FFE27A",
        "c2": "#FFFFFF",
        "r0": 0.35,
        "r1": 1.3,
        "dur": 380,
        "delay": 210
      },
      {
        "k": "burst",
        "at": "t",
        "n": 14,
        "speed": 2.4,
        "up": 1.2,
        "size": 0.22,
        "dur": 400,
        "delay": 210,
        "c1": "#FFE27A",
        "c2": "#FFFFFF"
      },
      {
        "k": "sparkle",
        "at": "t",
        "n": 10,
        "r": 0.5,
        "c1": "#FFE27A",
        "c2": "#FFFFFF",
        "dur": 520,
        "delay": 210
      }
    ],
    "hits": [
      {
        "k": "burst",
        "at": "t",
        "n": 8,
        "speed": 2.2,
        "up": 1,
        "size": 0.18,
        "dur": 300,
        "c1": "#FFF3C4",
        "c2": "#FFE27A"
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#FFE27A",
        "c2": "#FFFFFF",
        "size": 1.4,
        "dur": 200
      },
      {
        "k": "sparkle",
        "at": "t",
        "n": 4,
        "r": 0.5,
        "c1": "#FFFFFF",
        "c2": "#FFE27A",
        "dur": 320
      }
    ],
    "vfx": "성광 마법진 + 광휘 탄환 궤적(전격 아크 동반) + 대형 별섬광·성광 파문·별가루",
    "sfx": {
      "cast": [
        [
          "tone",
          "sine",
          880,
          1760,
          0.2,
          0.07,
          0,
          0.008
        ],
        [
          "shimmer",
          [
            1318.5,
            1568,
            1975.5
          ],
          0.3,
          0.05,
          0.02,
          0.01
        ],
        [
          "bell",
          1318.5,
          0.35,
          0.06,
          0.16
        ]
      ],
      "hit": [
        [
          "bell",
          1760,
          0.18,
          0.06,
          0
        ],
        [
          "noise",
          "highpass",
          5000,
          0,
          1,
          0.05,
          0.07,
          0
        ]
      ]
    }
  },
  "bless": {
    "name": "축복",
    "lunge": false,
    "await": 280,
    "steps": [
      {
        "k": "circle",
        "at": "t",
        "glyph": "star",
        "r": 0.85,
        "dur": 760,
        "c1": "#FFE27A",
        "c2": "#FFFFFF"
      },
      {
        "k": "pillar",
        "at": "t",
        "width": 0.7,
        "height": 2.4,
        "dur": 600,
        "c1": "#FFE9A8",
        "c2": "#FFFFFF"
      },
      {
        "k": "pulse",
        "at": "t",
        "r": 1.1,
        "height": 2.3,
        "dur": 720,
        "c1": "#FFE27A",
        "c2": "#FFE9A8",
        "leaves": true
      },
      {
        "k": "ring",
        "at": "t",
        "c1": "#FFD45C",
        "c2": "#FFE27A",
        "r0": 0.4,
        "r1": 1.25,
        "dur": 480
      },
      {
        "k": "aura",
        "at": "t",
        "n": 16,
        "r": 0.55,
        "height": 1.7,
        "dur": 720,
        "mode": "swirl",
        "c1": "#FFE27A",
        "c2": "#FFFFFF",
        "delay": 30
      },
      {
        "k": "rain",
        "at": "t",
        "n": 12,
        "r": 0.7,
        "dur": 620,
        "kind": "star",
        "c1": "#FFE27A",
        "c2": "#FFFFFF",
        "delay": 40
      },
      {
        "k": "sparkle",
        "at": "t",
        "n": 10,
        "r": 0.55,
        "c1": "#FFF3C4",
        "c2": "#FFE27A",
        "dur": 740,
        "delay": 50
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#FFE27A",
        "c2": "#FFFFFF",
        "size": 1.5,
        "dur": 260,
        "delay": 60
      }
    ],
    "hits": [],
    "vfx": "별 마법진 + 상승 축복 기둥·오라 펄스 + 흩날리는 성광 별가루·회전 반짝임",
    "sfx": {
      "cast": [
        [
          "arp",
          "triangle",
          [
            392,
            493.9,
            587.3,
            784,
            987.8
          ],
          0.055,
          0.3,
          0.055,
          0
        ],
        [
          "bell",
          1174.7,
          0.6,
          0.05,
          0.1
        ],
        [
          "tone",
          "sine",
          196,
          0,
          0.6,
          0.05,
          0,
          0.008
        ]
      ]
    }
  },
  "cleanse": {
    "name": "정화",
    "lunge": false,
    "await": 260,
    "steps": [
      {
        "k": "circle",
        "at": "t",
        "glyph": "eye",
        "r": 0.8,
        "dur": 720,
        "c1": "#CFF4FF",
        "c2": "#FFE27A"
      },
      {
        "k": "ring",
        "at": "t",
        "c1": "#CFF4FF",
        "c2": "#FFFFFF",
        "r0": 0.35,
        "r1": 1.2,
        "dur": 460
      },
      {
        "k": "ring",
        "at": "t",
        "c1": "#FFE27A",
        "c2": "#FFFFFF",
        "r0": 0.55,
        "r1": 1.45,
        "dur": 540,
        "delay": 90
      },
      {
        "k": "pulse",
        "at": "t",
        "r": 1.05,
        "height": 2.2,
        "dur": 640,
        "c1": "#CFF4FF",
        "c2": "#FFE27A",
        "leaves": true
      },
      {
        "k": "mist",
        "at": "t",
        "n": 5,
        "r": 0.6,
        "dur": 760,
        "c1": "#D8E8FF",
        "c2": "#FFFFFF",
        "delay": 40,
        "alpha": 0.26
      },
      {
        "k": "burst",
        "at": "t",
        "n": 12,
        "speed": 2,
        "up": 1,
        "size": 0.2,
        "dur": 460,
        "mode": "implode",
        "delay": 30,
        "c1": "#B58CFF",
        "c2": "#7A5BFF"
      },
      {
        "k": "sparkle",
        "at": "t",
        "n": 10,
        "r": 0.5,
        "c1": "#CFF4FF",
        "c2": "#FFFFFF",
        "dur": 720,
        "delay": 60
      }
    ],
    "hits": [],
    "vfx": "백청빛 정화 마법진 + 이중 정화 파문 + 빨려드는 보랏빛 저주 입자 + 상승 정화 기둥·별가루",
    "sfx": {
      "cast": [
        [
          "noise",
          "bandpass",
          800,
          3200,
          0.9,
          0.32,
          0.08,
          0
        ],
        [
          "arp",
          "sine",
          [
            1046.5,
            1318.5,
            1568,
            2093
          ],
          0.04,
          0.22,
          0.05,
          0.05
        ],
        [
          "bell",
          2093,
          0.5,
          0.04,
          0.12
        ]
      ]
    }
  },
  "guard_light": {
    "name": "수호의 빛",
    "lunge": false,
    "await": 260,
    "steps": [
      {
        "k": "circle",
        "at": "t",
        "glyph": "hex",
        "r": 0.88,
        "dur": 780,
        "c1": "#FFD45C",
        "c2": "#9ED0FF"
      },
      {
        "k": "pillar",
        "at": "t",
        "width": 0.75,
        "height": 2.5,
        "dur": 580,
        "c1": "#FFD45C",
        "c2": "#FFF3C4"
      },
      {
        "k": "pulse",
        "at": "t",
        "r": 1.15,
        "height": 2.4,
        "dur": 680,
        "c1": "#FFD45C",
        "c2": "#9ED0FF"
      },
      {
        "k": "ring",
        "at": "t",
        "c1": "#FFD45C",
        "c2": "#9ED0FF",
        "r0": 0.4,
        "r1": 1.3,
        "dur": 480
      },
      {
        "k": "aura",
        "at": "t",
        "n": 16,
        "r": 0.6,
        "height": 1.6,
        "dur": 680,
        "mode": "swirl",
        "c1": "#FFD45C",
        "c2": "#9ED0FF",
        "delay": 30
      },
      {
        "k": "sparkle",
        "at": "t",
        "n": 10,
        "r": 0.5,
        "c1": "#FFE27A",
        "c2": "#9ED0FF",
        "dur": 700,
        "delay": 50
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#FFD45C",
        "c2": "#FFF3C4",
        "size": 1.5,
        "dur": 280,
        "delay": 50
      }
    ],
    "hits": [],
    "vfx": "육각 방패 마법진 + 상승 수호 빛기둥·오라 펄스 + 소용돌이치는 성광·별가루",
    "sfx": {
      "cast": [
        [
          "tone",
          "sine",
          329.6,
          0,
          0.5,
          0.06,
          0,
          0.008
        ],
        [
          "tone",
          "sine",
          493.9,
          0,
          0.5,
          0.05,
          0.03,
          0.008
        ],
        [
          "tone",
          "sine",
          659.3,
          0,
          0.45,
          0.04,
          0.06,
          0.008
        ],
        [
          "shimmer",
          [
            987.8,
            1318.5
          ],
          0.4,
          0.045,
          0.08,
          0.01
        ]
      ]
    }
  },
  "fire_bolt": {
    "name": "불꽃 탄",
    "lunge": false,
    "await": 300,
    "hitstop": 50,
    "shake": {
      "amp": 0.05,
      "ms": 170
    },
    "steps": [
      {
        "k": "circle",
        "at": "c",
        "glyph": "tri",
        "r": 0.62,
        "dur": 460,
        "c1": "#FF7A2C",
        "c2": "#FFD45C"
      },
      {
        "k": "ring",
        "at": "c",
        "c1": "#FF7A2C",
        "c2": "#FFD45C",
        "r0": 0.35,
        "r1": 1.1,
        "dur": 360,
        "delay": 10
      },
      {
        "k": "proj",
        "at": "t",
        "from": "c",
        "to": "t",
        "kind": "fireball",
        "size": 0.66,
        "dur": 270,
        "arc": 0.5,
        "trail": true,
        "c1": "#FF6B2C",
        "c2": "#FFE27A"
      },
      {
        "k": "embers",
        "at": "c",
        "n": 6,
        "r": 0.3,
        "height": 1,
        "dur": 520,
        "c1": "#FF7A2C",
        "c2": "#FFD45C"
      },
      {
        "k": "fireball",
        "at": "t",
        "size": 1.55,
        "dur": 580,
        "c1": "#FF6B2C",
        "c2": "#FFD45C",
        "c3": "#FFF3C4",
        "delay": 205
      },
      {
        "k": "ring",
        "at": "t",
        "c1": "#FF6B2C",
        "c2": "#FFD45C",
        "r0": 0.35,
        "r1": 1.35,
        "dur": 400,
        "delay": 210
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#FF7A2C",
        "c2": "#FFE27A",
        "size": 2,
        "dur": 240,
        "delay": 210
      },
      {
        "k": "embers",
        "at": "t",
        "n": 14,
        "r": 0.55,
        "height": 1.7,
        "dur": 900,
        "c1": "#FF6B2C",
        "c2": "#FFD45C",
        "delay": 230
      },
      {
        "k": "scorch",
        "at": "t",
        "dur": 620,
        "delay": 220
      },
      {
        "k": "mist",
        "at": "t",
        "n": 4,
        "r": 0.5,
        "dur": 800,
        "c1": "#6A5148",
        "c2": "#FFFFFF",
        "delay": 250,
        "alpha": 0.26
      }
    ],
    "hits": [
      {
        "k": "burst",
        "at": "t",
        "n": 10,
        "speed": 2.6,
        "up": 1,
        "size": 0.22,
        "dur": 320,
        "c1": "#FFD45C",
        "c2": "#FFF3C4"
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#FF7A2C",
        "c2": "#FFE27A",
        "size": 1.5,
        "dur": 200
      },
      {
        "k": "embers",
        "at": "t",
        "n": 6,
        "r": 0.4,
        "height": 1,
        "dur": 520,
        "c1": "#FF7A2C",
        "c2": "#FFD45C"
      }
    ],
    "vfx": "화염 마법진 + 불꽃 탄환 궤적 → 폭발(백열 코어·이중 화염 파문·불티 분수·그을림·연기)",
    "sfx": {
      "cast": [
        [
          "noise",
          "lowpass",
          1200,
          240,
          0.9,
          0.3,
          0.12,
          0
        ],
        [
          "tone",
          "sawtooth",
          220,
          110,
          0.25,
          0.06,
          0,
          0.008
        ],
        [
          "shimmer",
          [
            1760,
            2093,
            1568
          ],
          0.2,
          0.035,
          0.1,
          0.03
        ]
      ],
      "hit": [
        [
          "noise",
          "lowpass",
          800,
          200,
          1,
          0.16,
          0.12,
          0
        ],
        [
          "thump",
          140,
          60,
          0.14,
          0.08,
          0
        ]
      ]
    }
  },
  "water_arrow": {
    "name": "물의 화살",
    "lunge": false,
    "await": 300,
    "hitstop": 45,
    "shake": {
      "amp": 0.045,
      "ms": 150
    },
    "steps": [
      {
        "k": "circle",
        "at": "c",
        "glyph": "circle",
        "r": 0.62,
        "dur": 460,
        "c1": "#9BE0FF",
        "c2": "#FFFFFF"
      },
      {
        "k": "ring",
        "at": "c",
        "c1": "#9BE0FF",
        "c2": "#FFFFFF",
        "r0": 0.35,
        "r1": 1.1,
        "dur": 360,
        "delay": 10
      },
      {
        "k": "proj",
        "at": "t",
        "from": "c",
        "to": "t",
        "kind": "ice",
        "size": 0.6,
        "dur": 270,
        "arc": 0.45,
        "trail": true,
        "c1": "#BFEFFF",
        "c2": "#FFFFFF"
      },
      {
        "k": "shards",
        "at": "t",
        "n": 8,
        "size": 1.05,
        "dur": 660,
        "c1": "#DFF8FF",
        "c2": "#7FD3FF",
        "delay": 205
      },
      {
        "k": "frost",
        "at": "t",
        "r": 1.1,
        "dur": 640,
        "c1": "#CFF4FF",
        "c2": "#7FD3FF",
        "delay": 210
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#CFF4FF",
        "c2": "#FFFFFF",
        "size": 1.8,
        "dur": 240,
        "delay": 210
      },
      {
        "k": "burst",
        "at": "t",
        "n": 14,
        "speed": 2.8,
        "up": 1.1,
        "size": 0.2,
        "dur": 420,
        "delay": 215,
        "c1": "#DFF8FF",
        "c2": "#7FD3FF"
      },
      {
        "k": "sparkle",
        "at": "t",
        "n": 8,
        "r": 0.5,
        "c1": "#DFF8FF",
        "c2": "#FFFFFF",
        "dur": 560,
        "delay": 220
      }
    ],
    "hits": [
      {
        "k": "shards",
        "at": "t",
        "n": 5,
        "size": 0.8,
        "dur": 480,
        "c1": "#DFF8FF",
        "c2": "#7FD3FF"
      },
      {
        "k": "burst",
        "at": "t",
        "n": 8,
        "speed": 2.6,
        "up": 0.9,
        "size": 0.18,
        "dur": 320,
        "c1": "#DFF8FF",
        "c2": "#FFFFFF"
      },
      {
        "k": "sparkle",
        "at": "t",
        "n": 4,
        "r": 0.5,
        "c1": "#CFF4FF",
        "c2": "#FFFFFF",
        "dur": 340
      }
    ],
    "vfx": "빙결 수정 화살 궤적 → 대상 타일에 얼음 결정 가시가 솟구치고 서리 마법진·눈결정·파편이 산산이 터짐",
    "sfx": {
      "cast": [
        [
          "tone",
          "sine",
          420,
          880,
          0.22,
          0.07,
          0,
          0.008
        ],
        [
          "noise",
          "bandpass",
          1400,
          700,
          1,
          0.2,
          0.07,
          0.03
        ],
        [
          "shimmer",
          [
            880,
            1174.7
          ],
          0.2,
          0.035,
          0.08,
          0.02
        ]
      ],
      "hit": [
        [
          "noise",
          "bandpass",
          900,
          400,
          1.2,
          0.1,
          0.09,
          0
        ],
        [
          "tone",
          "sine",
          660,
          330,
          0.08,
          0.05,
          0,
          0.008
        ]
      ]
    }
  },
  "wind_blade": {
    "name": "바람 칼날",
    "lunge": false,
    "await": 320,
    "hitstop": 45,
    "shake": {
      "amp": 0.045,
      "ms": 150
    },
    "steps": [
      {
        "k": "circle",
        "at": "c",
        "glyph": "tri",
        "r": 0.62,
        "dur": 480,
        "c1": "#7BD86A",
        "c2": "#FFFFFF"
      },
      {
        "k": "ring",
        "at": "c",
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "r0": 0.35,
        "r1": 1.1,
        "dur": 380,
        "delay": 10
      },
      {
        "k": "beam",
        "at": "t",
        "from": "c",
        "to": "last",
        "kind": "wave",
        "width": 0.34,
        "dur": 300,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF"
      },
      {
        "k": "swordwave",
        "at": "t",
        "from": "c",
        "to": "last",
        "size": 1.45,
        "dur": 300,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "delay": 30
      },
      {
        "k": "combo",
        "at": "all",
        "hits": 2,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "scale": 1.35,
        "dur": 220,
        "delay": 140
      },
      {
        "k": "leaves",
        "at": "all",
        "n": 12,
        "r": 0.7,
        "height": 1.8,
        "dur": 820,
        "c1": "#7BD86A",
        "c2": "#B7F0C8",
        "delay": 60
      },
      {
        "k": "burst",
        "at": "all",
        "n": 10,
        "speed": 2.6,
        "up": 0.9,
        "size": 0.2,
        "dur": 380,
        "delay": 140,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF"
      },
      {
        "k": "ring",
        "at": "all",
        "c1": "#7BD86A",
        "c2": "#FFFFFF",
        "r0": 0.35,
        "r1": 1.15,
        "dur": 380,
        "delay": 140
      }
    ],
    "hits": [
      {
        "k": "slash",
        "at": "all",
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "angle": 0.3,
        "scale": 1,
        "dur": 150
      },
      {
        "k": "burst",
        "at": "all",
        "n": 7,
        "speed": 2.4,
        "up": 0.8,
        "size": 0.18,
        "dur": 320,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF"
      },
      {
        "k": "leaves",
        "at": "all",
        "n": 4,
        "r": 0.5,
        "height": 1.2,
        "dur": 560,
        "c1": "#7BD86A",
        "c2": "#B7F0C8"
      }
    ],
    "vfx": "바람 마법진 + 직선을 쓸고 가는 초록 검기 파동·바람 물결 + 회오리 낙엽·칼날 섬광",
    "sfx": {
      "cast": [
        [
          "noise",
          "bandpass",
          2200,
          4200,
          0.8,
          0.22,
          0.1,
          0
        ],
        [
          "tone",
          "sine",
          1200,
          2000,
          0.18,
          0.04,
          0,
          0.008
        ],
        [
          "noise",
          "highpass",
          5000,
          7000,
          0.9,
          0.12,
          0.05,
          0.12
        ]
      ],
      "hit": [
        [
          "noise",
          "highpass",
          3800,
          0,
          1,
          0.06,
          0.09,
          0
        ]
      ]
    }
  },
  "healing_wave": {
    "name": "치유의 물결",
    "lunge": false,
    "await": 280,
    "steps": [
      {
        "k": "circle",
        "at": "t",
        "glyph": "circle",
        "r": 0.88,
        "dur": 780,
        "c1": "#9BE0FF",
        "c2": "#7BF29A"
      },
      {
        "k": "ring",
        "at": "t",
        "c1": "#9BE0FF",
        "c2": "#FFFFFF",
        "r0": 0.35,
        "r1": 1.25,
        "dur": 480
      },
      {
        "k": "ring",
        "at": "t",
        "c1": "#7BF29A",
        "c2": "#FFFFFF",
        "r0": 0.55,
        "r1": 1.5,
        "dur": 560,
        "delay": 90
      },
      {
        "k": "pillar",
        "at": "t",
        "width": 0.75,
        "height": 2.5,
        "dur": 600,
        "c1": "#9BE0FF",
        "c2": "#FFFFFF"
      },
      {
        "k": "pulse",
        "at": "t",
        "r": 1.1,
        "height": 2.4,
        "dur": 720,
        "c1": "#9BE0FF",
        "c2": "#7BF29A",
        "leaves": true
      },
      {
        "k": "aura",
        "at": "t",
        "n": 16,
        "r": 0.58,
        "height": 1.7,
        "dur": 720,
        "mode": "swirl",
        "c1": "#9BE0FF",
        "c2": "#7BF29A",
        "delay": 30
      },
      {
        "k": "rain",
        "at": "t",
        "n": 10,
        "r": 0.65,
        "dur": 600,
        "kind": "bubble",
        "c1": "#CFF4FF",
        "c2": "#FFFFFF",
        "delay": 60
      },
      {
        "k": "sparkle",
        "at": "t",
        "n": 10,
        "r": 0.5,
        "c1": "#CFF4FF",
        "c2": "#7BF29A",
        "dur": 740,
        "delay": 60
      }
    ],
    "hits": [],
    "vfx": "청록 물결 마법진 + 상승 치유 기둥·오라 펄스 + 소용돌이치는 물방울·거품·별가루",
    "sfx": {
      "cast": [
        [
          "tone",
          "sine",
          392,
          784,
          0.3,
          0.07,
          0,
          0.008
        ],
        [
          "arp",
          "sine",
          [
            587.3,
            784,
            880,
            1174.7
          ],
          0.06,
          0.24,
          0.045,
          0.06
        ],
        [
          "noise",
          "bandpass",
          1100,
          1600,
          1.1,
          0.3,
          0.05,
          0.02
        ]
      ]
    }
  },
  "fire_burst": {
    "name": "화염 폭발",
    "lunge": false,
    "await": 360,
    "hitstop": 70,
    "shake": {
      "amp": 0.085,
      "ms": 300
    },
    "steps": [
      {
        "k": "circle",
        "at": "t",
        "glyph": "tri",
        "r": 1,
        "dur": 760,
        "c1": "#FF7A2C",
        "c2": "#FFD45C"
      },
      {
        "k": "fireball",
        "at": "t",
        "size": 2,
        "dur": 640,
        "c1": "#FF6B2C",
        "c2": "#FFD45C",
        "c3": "#FFF3C4"
      },
      {
        "k": "ring",
        "at": "t",
        "c1": "#FF6B2C",
        "c2": "#FFD45C",
        "r0": 0.35,
        "r1": 1.55,
        "dur": 460,
        "delay": 20
      },
      {
        "k": "wave",
        "at": "t",
        "kind": "rings",
        "c1": "#FF6B2C",
        "c2": "#FFD45C",
        "r1": 1.9,
        "dur": 520,
        "delay": 30
      },
      {
        "k": "pillar",
        "at": "all",
        "width": 0.85,
        "height": 2.9,
        "dur": 560,
        "c1": "#FF6B2C",
        "c2": "#FFE27A",
        "delay": 40
      },
      {
        "k": "embers",
        "at": "t",
        "n": 20,
        "r": 0.8,
        "height": 2.2,
        "dur": 1000,
        "c1": "#FF7A2C",
        "c2": "#FFD45C",
        "delay": 40
      },
      {
        "k": "burst",
        "at": "t",
        "n": 18,
        "speed": 2.8,
        "up": 1.8,
        "size": 0.26,
        "dur": 560,
        "mode": "fountain",
        "delay": 30,
        "c1": "#FF7A2C",
        "c2": "#FFD45C"
      },
      {
        "k": "burst",
        "at": "t",
        "n": 14,
        "speed": 3.4,
        "up": 0.8,
        "size": 0.22,
        "dur": 460,
        "mode": "radial",
        "delay": 50,
        "c1": "#FFD45C",
        "c2": "#FFF3C4"
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#FF7A2C",
        "c2": "#FFE27A",
        "size": 2.6,
        "dur": 280,
        "delay": 25
      },
      {
        "k": "scorch",
        "at": "all",
        "dur": 860,
        "delay": 60
      },
      {
        "k": "mist",
        "at": "all",
        "n": 5,
        "r": 0.7,
        "dur": 900,
        "c1": "#6A5148",
        "c2": "#FFFFFF",
        "delay": 140,
        "alpha": 0.28
      }
    ],
    "hits": [
      {
        "k": "burst",
        "at": "t",
        "n": 12,
        "speed": 2.8,
        "up": 1.2,
        "size": 0.22,
        "dur": 320,
        "c1": "#FFD45C",
        "c2": "#FFF3C4"
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#FF7A2C",
        "c2": "#FFE27A",
        "size": 1.7,
        "dur": 200
      },
      {
        "k": "embers",
        "at": "t",
        "n": 6,
        "r": 0.45,
        "height": 1.2,
        "dur": 560,
        "c1": "#FF7A2C",
        "c2": "#FFD45C"
      }
    ],
    "vfx": "화염 마법진 + 반경을 덮는 대폭발(백열 코어·이중 화염 파문·화염기둥·불티 분수·그을림·연기)",
    "sfx": {
      "cast": [
        [
          "thump",
          150,
          40,
          0.3,
          0.16,
          0.02
        ],
        [
          "noise",
          "lowpass",
          1400,
          120,
          0.8,
          0.42,
          0.16,
          0
        ],
        [
          "shimmer",
          [
            1174.7,
            880,
            659.3,
            493.9
          ],
          0.25,
          0.04,
          0.08,
          0.05
        ],
        [
          "tone",
          "sawtooth",
          180,
          60,
          0.3,
          0.07,
          0.02,
          0.008
        ]
      ],
      "hit": [
        [
          "noise",
          "lowpass",
          600,
          150,
          1,
          0.2,
          0.13,
          0
        ],
        [
          "thump",
          120,
          50,
          0.16,
          0.1,
          0
        ]
      ]
    }
  },
  "aimed_shot": {
    "name": "견제 사격",
    "lunge": false,
    "await": 290,
    "hitstop": 40,
    "steps": [
      {
        "k": "ring",
        "at": "c",
        "c1": "#FFE08A",
        "c2": "#FFFFFF",
        "r0": 0.3,
        "r1": 0.95,
        "dur": 320
      },
      {
        "k": "proj",
        "at": "t",
        "from": "c",
        "to": "t",
        "kind": "arrow",
        "size": 0.5,
        "dur": 260,
        "arc": 0.42,
        "trail": true,
        "c1": "#EAF6FF",
        "c2": "#FFFFFF"
      },
      {
        "k": "streak",
        "at": "t",
        "from": "c",
        "to": "t",
        "width": 0.14,
        "dur": 220,
        "c1": "#EAF6FF",
        "c2": "#FFFFFF",
        "delay": 40
      },
      {
        "k": "combo",
        "at": "t",
        "hits": 1,
        "c1": "#EAF6FF",
        "c2": "#FFFFFF",
        "scale": 1.15,
        "dur": 190,
        "delay": 205
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#FFFFFF",
        "c2": "#EAF6FF",
        "size": 1.4,
        "dur": 200,
        "delay": 205
      },
      {
        "k": "burst",
        "at": "t",
        "n": 9,
        "speed": 2.4,
        "up": 0.7,
        "size": 0.18,
        "dur": 320,
        "delay": 205,
        "c1": "#EAF6FF",
        "c2": "#FFFFFF"
      },
      {
        "k": "sparkle",
        "at": "t",
        "n": 4,
        "r": 0.5,
        "c1": "#FFFFFF",
        "c2": "#EAF6FF",
        "dur": 360,
        "delay": 220
      }
    ],
    "hits": [
      {
        "k": "slash",
        "at": "t",
        "c1": "#FFFFFF",
        "c2": "#FFFFFF",
        "angle": 0.15,
        "scale": 0.85,
        "dur": 130
      },
      {
        "k": "burst",
        "at": "t",
        "n": 6,
        "speed": 2.2,
        "up": 0.6,
        "size": 0.16,
        "dur": 280,
        "c1": "#EAF6FF",
        "c2": "#FFFFFF"
      }
    ],
    "vfx": "저완만한 은백색 화살 궤적 + 궤적 잔광 + 명중 섬광·작은 철편 스파크",
    "sfx": {
      "cast": [
        [
          "pluck",
          240,
          0.12,
          0.1,
          0
        ],
        [
          "noise",
          "highpass",
          4600,
          6800,
          1.2,
          0.16,
          0.07,
          0.01
        ],
        [
          "tone",
          "sine",
          1900,
          1200,
          0.08,
          0.03,
          0.03,
          0.008
        ]
      ],
      "hit": [
        [
          "noise",
          "bandpass",
          2200,
          1400,
          1.4,
          0.05,
          0.09,
          0
        ]
      ]
    }
  },
  "sharp_arrow": {
    "name": "날카로운 화살",
    "lunge": false,
    "await": 300,
    "hitstop": 45,
    "steps": [
      {
        "k": "circle",
        "at": "c",
        "glyph": "tri",
        "r": 0.58,
        "dur": 460,
        "c1": "#7BD86A",
        "c2": "#FFFFFF"
      },
      {
        "k": "burst",
        "at": "c",
        "n": 10,
        "speed": 1.8,
        "up": 0.9,
        "size": 0.18,
        "dur": 320,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "mode": "implode"
      },
      {
        "k": "proj",
        "at": "t",
        "from": "c",
        "to": "t",
        "kind": "arrow",
        "size": 0.55,
        "dur": 270,
        "arc": 0.42,
        "trail": true,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF"
      },
      {
        "k": "swordwave",
        "at": "t",
        "from": "c",
        "to": "t",
        "size": 1.05,
        "dur": 260,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "delay": 40
      },
      {
        "k": "combo",
        "at": "t",
        "hits": 2,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "scale": 1.3,
        "dur": 210,
        "delay": 215
      },
      {
        "k": "slash",
        "at": "t",
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "angle": 0.4,
        "scale": 1.5,
        "dur": 190,
        "delay": 215
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "size": 1.7,
        "dur": 220,
        "delay": 215
      },
      {
        "k": "burst",
        "at": "t",
        "n": 12,
        "speed": 2.8,
        "up": 0.9,
        "size": 0.2,
        "dur": 360,
        "delay": 215,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF"
      },
      {
        "k": "leaves",
        "at": "t",
        "n": 6,
        "r": 0.5,
        "height": 1.3,
        "dur": 620,
        "c1": "#7BD86A",
        "c2": "#B7F0C8",
        "delay": 215
      }
    ],
    "hits": [
      {
        "k": "slash",
        "at": "t",
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "angle": 0.3,
        "scale": 1,
        "dur": 140
      },
      {
        "k": "burst",
        "at": "t",
        "n": 7,
        "speed": 2.4,
        "up": 0.8,
        "size": 0.18,
        "dur": 300,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF"
      }
    ],
    "vfx": "바람 마법진(흡기) + 초록 바람 화살 궤적·검기 파동 + 날카로운 초록 칼날 섬광·낙엽",
    "sfx": {
      "cast": [
        [
          "pluck",
          300,
          0.12,
          0.09,
          0
        ],
        [
          "noise",
          "bandpass",
          3000,
          5200,
          1,
          0.18,
          0.09,
          0.01
        ],
        [
          "tone",
          "sine",
          1500,
          2300,
          0.12,
          0.04,
          0.03,
          0.008
        ]
      ],
      "hit": [
        [
          "noise",
          "highpass",
          4200,
          0,
          1.1,
          0.06,
          0.09,
          0
        ]
      ]
    }
  },
  "double_shot": {
    "name": "두 발 사격",
    "lunge": false,
    "await": 360,
    "hitstop": 45,
    "shake": {
      "amp": 0.04,
      "ms": 150
    },
    "steps": [
      {
        "k": "ring",
        "at": "c",
        "c1": "#FFE08A",
        "c2": "#FFFFFF",
        "r0": 0.3,
        "r1": 0.95,
        "dur": 320
      },
      {
        "k": "proj",
        "at": "t",
        "from": "c",
        "to": "t",
        "kind": "arrow",
        "size": 0.5,
        "dur": 260,
        "arc": 0.4,
        "trail": true,
        "c1": "#FFE9B0",
        "c2": "#FFFFFF"
      },
      {
        "k": "proj",
        "at": "t",
        "from": "c",
        "to": "t",
        "kind": "arrow",
        "size": 0.5,
        "dur": 260,
        "arc": 0.52,
        "trail": true,
        "c1": "#FFE9B0",
        "c2": "#FFFFFF",
        "delay": 130
      },
      {
        "k": "combo",
        "at": "t",
        "hits": 1,
        "c1": "#FFE9B0",
        "c2": "#FFFFFF",
        "scale": 1.15,
        "dur": 190,
        "delay": 200
      },
      {
        "k": "combo",
        "at": "t",
        "hits": 1,
        "c1": "#FFE9B0",
        "c2": "#FFFFFF",
        "scale": 1.15,
        "dur": 190,
        "delay": 330
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#FFE9B0",
        "c2": "#FFFFFF",
        "size": 1.5,
        "dur": 200,
        "delay": 200
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#FFE9B0",
        "c2": "#FFFFFF",
        "size": 1.5,
        "dur": 200,
        "delay": 330
      },
      {
        "k": "burst",
        "at": "t",
        "n": 9,
        "speed": 2.4,
        "up": 0.7,
        "size": 0.18,
        "dur": 320,
        "delay": 200,
        "c1": "#FFE9B0",
        "c2": "#FFFFFF"
      },
      {
        "k": "burst",
        "at": "t",
        "n": 9,
        "speed": 2.4,
        "up": 0.7,
        "size": 0.18,
        "dur": 320,
        "delay": 330,
        "c1": "#FFE9B0",
        "c2": "#FFFFFF"
      },
      {
        "k": "sparkle",
        "at": "t",
        "n": 5,
        "r": 0.5,
        "c1": "#FFE9B0",
        "c2": "#FFFFFF",
        "dur": 360,
        "delay": 330
      }
    ],
    "hits": [
      {
        "k": "slash",
        "at": "t",
        "c1": "#FFFFFF",
        "c2": "#FFFFFF",
        "angle": 0.2,
        "scale": 0.9,
        "dur": 130
      },
      {
        "k": "burst",
        "at": "t",
        "n": 6,
        "speed": 2.2,
        "up": 0.6,
        "size": 0.16,
        "dur": 280,
        "c1": "#FFE9B0",
        "c2": "#FFFFFF"
      }
    ],
    "vfx": "0.13초 간격 연속 2발 화살 궤적 + 각각의 명중 섬광·연타 스파크·별반짝임",
    "sfx": {
      "cast": [
        [
          "pluck",
          250,
          0.11,
          0.1,
          0
        ],
        [
          "pluck",
          300,
          0.11,
          0.09,
          0.11
        ],
        [
          "noise",
          "highpass",
          4400,
          6400,
          1.1,
          0.1,
          0.06,
          0.01
        ],
        [
          "noise",
          "highpass",
          5000,
          7000,
          1.1,
          0.1,
          0.06,
          0.12
        ]
      ],
      "hit": [
        [
          "noise",
          "bandpass",
          2400,
          0,
          1.3,
          0.05,
          0.08,
          0
        ]
      ]
    }
  },
  "wind_pierce": {
    "name": "바람 관통",
    "lunge": false,
    "await": 320,
    "hitstop": 50,
    "shake": {
      "amp": 0.05,
      "ms": 170
    },
    "steps": [
      {
        "k": "circle",
        "at": "c",
        "glyph": "tri",
        "r": 0.62,
        "dur": 500,
        "c1": "#7BD86A",
        "c2": "#FFFFFF"
      },
      {
        "k": "ring",
        "at": "c",
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "r0": 0.35,
        "r1": 1.1,
        "dur": 380,
        "delay": 10
      },
      {
        "k": "beam",
        "at": "t",
        "from": "c",
        "to": "last",
        "kind": "wave",
        "width": 0.32,
        "dur": 300,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF"
      },
      {
        "k": "streak",
        "at": "t",
        "from": "c",
        "to": "last",
        "width": 0.16,
        "dur": 240,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "delay": 20
      },
      {
        "k": "swordwave",
        "at": "t",
        "from": "c",
        "to": "last",
        "size": 1.35,
        "dur": 290,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "delay": 30
      },
      {
        "k": "combo",
        "at": "all",
        "hits": 2,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "scale": 1.35,
        "dur": 210,
        "delay": 140
      },
      {
        "k": "leaves",
        "at": "all",
        "n": 12,
        "r": 0.7,
        "height": 1.7,
        "dur": 800,
        "c1": "#7BD86A",
        "c2": "#B7F0C8",
        "delay": 60
      },
      {
        "k": "burst",
        "at": "all",
        "n": 10,
        "speed": 2.8,
        "up": 0.8,
        "size": 0.2,
        "dur": 380,
        "delay": 140,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF"
      },
      {
        "k": "ring",
        "at": "all",
        "c1": "#7BD86A",
        "c2": "#FFFFFF",
        "r0": 0.35,
        "r1": 1.15,
        "dur": 380,
        "delay": 140
      }
    ],
    "hits": [
      {
        "k": "slash",
        "at": "all",
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "angle": 0.25,
        "scale": 1,
        "dur": 150
      },
      {
        "k": "burst",
        "at": "all",
        "n": 7,
        "speed": 2.4,
        "up": 0.8,
        "size": 0.18,
        "dur": 320,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF"
      }
    ],
    "vfx": "바람 마법진 + 일직선을 꿰뚫는 초록 바람 광궤·검기 파동 + 관통 섬광·회오리 낙엽",
    "sfx": {
      "cast": [
        [
          "pluck",
          260,
          0.1,
          0.07,
          0
        ],
        [
          "noise",
          "bandpass",
          2600,
          5200,
          1.4,
          0.24,
          0.1,
          0.02
        ],
        [
          "tone",
          "sine",
          1600,
          2600,
          0.2,
          0.045,
          0.02,
          0.008
        ]
      ],
      "hit": [
        [
          "noise",
          "highpass",
          4500,
          6000,
          1.2,
          0.06,
          0.08,
          0
        ]
      ]
    }
  },
  "sky_charge": {
    "name": "창공 돌격",
    "lunge": true,
    "await": 300,
    "hitstop": 60,
    "shake": {
      "amp": 0.055,
      "ms": 200
    },
    "steps": [
      {
        "k": "circle",
        "at": "c",
        "glyph": "tri",
        "r": 0.66,
        "dur": 500,
        "c1": "#7BD86A",
        "c2": "#FFFFFF"
      },
      {
        "k": "wave",
        "at": "c",
        "kind": "swirl",
        "c1": "#7BD86A",
        "c2": "#FFFFFF",
        "r1": 1.3,
        "dur": 360
      },
      {
        "k": "swordwave",
        "at": "t",
        "from": "c",
        "to": "t",
        "size": 1.4,
        "dur": 260,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF"
      },
      {
        "k": "combo",
        "at": "t",
        "hits": 3,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "scale": 1.45,
        "dur": 230,
        "delay": 110,
        "angle": 0.3
      },
      {
        "k": "slash",
        "at": "t",
        "c1": "#7BD86A",
        "c2": "#FFFFFF",
        "angle": 0.7,
        "scale": 1.6,
        "dur": 210,
        "delay": 120
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "size": 1.9,
        "dur": 220,
        "delay": 120
      },
      {
        "k": "burst",
        "at": "t",
        "n": 14,
        "speed": 2.6,
        "up": 1.1,
        "size": 0.22,
        "dur": 400,
        "delay": 120,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF"
      },
      {
        "k": "leaves",
        "at": "t",
        "n": 10,
        "r": 0.6,
        "height": 1.7,
        "dur": 760,
        "c1": "#7BD86A",
        "c2": "#B7F0C8",
        "delay": 120
      },
      {
        "k": "ring",
        "at": "t",
        "c1": "#7BD86A",
        "c2": "#FFFFFF",
        "r0": 0.35,
        "r1": 1.25,
        "dur": 380,
        "delay": 120
      },
      {
        "k": "pulse",
        "at": "t",
        "r": 1,
        "height": 1.8,
        "dur": 460,
        "c1": "#B7F0C8",
        "c2": "#7BD86A",
        "delay": 110
      }
    ],
    "hits": [
      {
        "k": "slash",
        "at": "t",
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "angle": 0.4,
        "scale": 1,
        "dur": 140
      },
      {
        "k": "burst",
        "at": "t",
        "n": 8,
        "speed": 2.4,
        "up": 0.8,
        "size": 0.18,
        "dur": 300,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF"
      },
      {
        "k": "leaves",
        "at": "t",
        "n": 4,
        "r": 0.45,
        "height": 1.1,
        "dur": 520,
        "c1": "#7BD86A",
        "c2": "#B7F0C8"
      }
    ],
    "vfx": "돌풍 소용돌이 마법진 + 검기 돌격 + 3연 창격·깃잎 바람·상승 여파와 확산 고리",
    "sfx": {
      "cast": [
        [
          "noise",
          "bandpass",
          1600,
          3600,
          0.9,
          0.26,
          0.1,
          0
        ],
        [
          "tone",
          "sine",
          700,
          1400,
          0.22,
          0.05,
          0.02,
          0.008
        ],
        [
          "noise",
          "highpass",
          4200,
          2500,
          0.8,
          0.12,
          0.07,
          0.13
        ]
      ],
      "hit": [
        [
          "noise",
          "bandpass",
          3000,
          1800,
          1.3,
          0.06,
          0.09,
          0
        ],
        [
          "tone",
          "triangle",
          260,
          180,
          0.06,
          0.06,
          0,
          0.008
        ]
      ]
    }
  },
  "gust_lance": {
    "name": "돌풍 창격",
    "lunge": false,
    "await": 300,
    "hitstop": 45,
    "shake": {
      "amp": 0.05,
      "ms": 170
    },
    "steps": [
      {
        "k": "circle",
        "at": "c",
        "glyph": "tri",
        "r": 0.62,
        "dur": 500,
        "c1": "#7BD86A",
        "c2": "#FFFFFF"
      },
      {
        "k": "ring",
        "at": "c",
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "r0": 0.35,
        "r1": 1.1,
        "dur": 380,
        "delay": 10
      },
      {
        "k": "streak",
        "at": "t",
        "from": "c",
        "to": "last",
        "width": 0.26,
        "dur": 250,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "delay": 10
      },
      {
        "k": "beam",
        "at": "t",
        "from": "c",
        "to": "last",
        "kind": "wave",
        "width": 0.34,
        "dur": 300,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF"
      },
      {
        "k": "swordwave",
        "at": "t",
        "from": "c",
        "to": "last",
        "size": 1.35,
        "dur": 290,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "delay": 20
      },
      {
        "k": "wave",
        "at": "c",
        "kind": "chevron",
        "dir": "c2last",
        "r1": 1.5,
        "dur": 320,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "delay": 40
      },
      {
        "k": "combo",
        "at": "all",
        "hits": 2,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "scale": 1.3,
        "dur": 210,
        "delay": 140
      },
      {
        "k": "leaves",
        "at": "all",
        "n": 12,
        "r": 0.65,
        "height": 1.6,
        "dur": 780,
        "c1": "#7BD86A",
        "c2": "#B7F0C8",
        "delay": 50
      },
      {
        "k": "burst",
        "at": "all",
        "n": 10,
        "speed": 2.6,
        "up": 0.9,
        "size": 0.2,
        "dur": 380,
        "delay": 140,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF"
      },
      {
        "k": "ring",
        "at": "all",
        "c1": "#7BD86A",
        "c2": "#FFFFFF",
        "r0": 0.35,
        "r1": 1.15,
        "dur": 380,
        "delay": 140
      }
    ],
    "hits": [
      {
        "k": "slash",
        "at": "all",
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "angle": 0.2,
        "scale": 0.95,
        "dur": 140
      },
      {
        "k": "burst",
        "at": "all",
        "n": 7,
        "speed": 2.4,
        "up": 0.8,
        "size": 0.18,
        "dur": 300,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF"
      }
    ],
    "vfx": "초록 창 궤적 스트리크 + 돌풍 셰브런·바람 물결 + 검기 파동·깃잎 소용돌이",
    "sfx": {
      "cast": [
        [
          "noise",
          "bandpass",
          1400,
          3000,
          1.1,
          0.2,
          0.09,
          0
        ],
        [
          "tone",
          "sawtooth",
          520,
          1040,
          0.16,
          0.045,
          0,
          0.008
        ],
        [
          "pluck",
          340,
          0.08,
          0.07,
          0
        ]
      ],
      "hit": [
        [
          "noise",
          "bandpass",
          2600,
          1200,
          1.2,
          0.06,
          0.09,
          0
        ]
      ]
    }
  },
  "sky_guard": {
    "name": "하늘의 수호",
    "lunge": false,
    "await": 260,
    "steps": [
      {
        "k": "circle",
        "at": "c",
        "glyph": "tri",
        "r": 0.9,
        "dur": 820,
        "c1": "#6FE0D8",
        "c2": "#B7F0C8"
      },
      {
        "k": "pillar",
        "at": "c",
        "width": 0.72,
        "height": 2.4,
        "dur": 600,
        "c1": "#6FE0D8",
        "c2": "#FFFFFF"
      },
      {
        "k": "pulse",
        "at": "c",
        "r": 1.15,
        "height": 2.3,
        "dur": 700,
        "c1": "#6FE0D8",
        "c2": "#B7F0C8",
        "leaves": true
      },
      {
        "k": "ring",
        "at": "c",
        "c1": "#6FE0D8",
        "c2": "#FFFFFF",
        "r0": 0.4,
        "r1": 1.3,
        "dur": 480
      },
      {
        "k": "aura",
        "at": "c",
        "n": 16,
        "r": 0.6,
        "height": 1.6,
        "dur": 700,
        "mode": "swirl",
        "c1": "#6FE0D8",
        "c2": "#B7F0C8",
        "delay": 30
      },
      {
        "k": "leaves",
        "at": "c",
        "n": 10,
        "r": 0.6,
        "height": 1.6,
        "dur": 860,
        "c1": "#8FE8C8",
        "c2": "#D8FFF0",
        "delay": 40
      },
      {
        "k": "flash",
        "at": "c",
        "c1": "#6FE0D8",
        "c2": "#FFFFFF",
        "size": 1.5,
        "dur": 280,
        "delay": 60
      },
      {
        "k": "sparkle",
        "at": "c",
        "n": 8,
        "r": 0.5,
        "c1": "#D8FFF0",
        "c2": "#6FE0D8",
        "dur": 720,
        "delay": 60
      }
    ],
    "hits": [],
    "vfx": "청록 삼각 마법진 + 상승 하늘 수호 기둥·오라 펄스 + 소용돌이 바람·깃잎·반짝임",
    "sfx": {
      "cast": [
        [
          "tone",
          "sine",
          440,
          660,
          0.35,
          0.06,
          0,
          0.008
        ],
        [
          "shimmer",
          [
            1318.5,
            1568,
            1174.7
          ],
          0.35,
          0.045,
          0.05,
          0.012
        ],
        [
          "noise",
          "bandpass",
          1800,
          2600,
          2,
          0.4,
          0.05,
          0
        ],
        [
          "bell",
          880,
          0.45,
          0.045,
          0.1
        ]
      ]
    }
  },
  "holy_judgment": {
    "name": "심판의 검",
    "lunge": true,
    "await": 340,
    "hitstop": 85,
    "shake": {
      "amp": 0.09,
      "ms": 300
    },
    "steps": [
      {
        "k": "circle",
        "at": "t",
        "glyph": "star",
        "r": 1.05,
        "dur": 820,
        "c1": "#FFD45C",
        "c2": "#FFFFFF"
      },
      {
        "k": "ring",
        "at": "t",
        "c1": "#FFD45C",
        "c2": "#FFFFFF",
        "r0": 0.35,
        "r1": 1.5,
        "dur": 460,
        "delay": 10
      },
      {
        "k": "lightning",
        "at": "t",
        "branches": 3,
        "width": 0.28,
        "dur": 360,
        "c1": "#FFF1B0",
        "c2": "#FFFFFF",
        "delay": 30
      },
      {
        "k": "pillar",
        "at": "t",
        "width": 0.95,
        "height": 3.4,
        "dur": 640,
        "c1": "#FFD45C",
        "c2": "#FFFFFF",
        "delay": 50
      },
      {
        "k": "swordwave",
        "at": "t",
        "from": "c",
        "to": "t",
        "size": 1.6,
        "dur": 280,
        "c1": "#FFD45C",
        "c2": "#FFFFFF",
        "delay": 60
      },
      {
        "k": "combo",
        "at": "t",
        "hits": 3,
        "c1": "#FFD45C",
        "c2": "#FFFFFF",
        "scale": 1.75,
        "dur": 240,
        "delay": 110
      },
      {
        "k": "slash",
        "at": "t",
        "c1": "#FFD45C",
        "c2": "#FFFFFF",
        "angle": -0.5,
        "scale": 2,
        "dur": 240,
        "delay": 120
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#FFE27A",
        "c2": "#FFFFFF",
        "size": 2.8,
        "dur": 280,
        "delay": 100
      },
      {
        "k": "burst",
        "at": "t",
        "n": 20,
        "speed": 2.6,
        "up": 1.9,
        "size": 0.26,
        "dur": 560,
        "mode": "fountain",
        "delay": 110,
        "c1": "#FFD45C",
        "c2": "#FFF3C4"
      },
      {
        "k": "wave",
        "at": "t",
        "kind": "rings",
        "c1": "#FFD45C",
        "c2": "#FFFFFF",
        "r1": 1.8,
        "dur": 520,
        "delay": 80
      },
      {
        "k": "pulse",
        "at": "t",
        "r": 1.35,
        "height": 2.6,
        "dur": 600,
        "c1": "#FFD45C",
        "c2": "#FFF3C4",
        "delay": 90
      },
      {
        "k": "sparkle",
        "at": "t",
        "n": 12,
        "r": 0.5,
        "c1": "#FFE27A",
        "c2": "#FFFFFF",
        "dur": 640,
        "delay": 110
      },
      {
        "k": "scorch",
        "at": "t",
        "dur": 760,
        "delay": 120
      }
    ],
    "hits": [
      {
        "k": "burst",
        "at": "t",
        "n": 12,
        "speed": 2.6,
        "up": 1.4,
        "size": 0.22,
        "dur": 340,
        "c1": "#FFF3C4",
        "c2": "#FFD45C"
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#FFE27A",
        "c2": "#FFFFFF",
        "size": 1.8,
        "dur": 200
      },
      {
        "k": "slash",
        "at": "t",
        "c1": "#FFFFFF",
        "c2": "#FFFFFF",
        "angle": -0.2,
        "scale": 1.1,
        "dur": 150
      }
    ],
    "vfx": "별 마법진 위로 성광 낙뢰가 내리꽂히고 거대 성광 기둥·3연 십자 참격·확산 성광 고리·그을림까지",
    "sfx": {
      "cast": [
        [
          "bell",
          523.3,
          0.9,
          0.09,
          0
        ],
        [
          "arp",
          "sine",
          [
            659.3,
            784,
            987.8,
            1318.5
          ],
          0.05,
          0.3,
          0.055,
          0.1
        ],
        [
          "noise",
          "highpass",
          3600,
          6000,
          0.8,
          0.3,
          0.08,
          0.02
        ],
        [
          "tone",
          "triangle",
          261.6,
          523.3,
          0.3,
          0.06,
          0,
          0.008
        ]
      ],
      "hit": [
        [
          "bell",
          1046.5,
          0.3,
          0.07,
          0
        ],
        [
          "thump",
          120,
          50,
          0.16,
          0.1,
          0
        ]
      ]
    }
  },
  "drain_slash": {
    "name": "흡혈 베기",
    "lunge": true,
    "await": 300,
    "hitstop": 55,
    "shake": {
      "amp": 0.045,
      "ms": 160
    },
    "steps": [
      {
        "k": "circle",
        "at": "c",
        "glyph": "eye",
        "r": 0.66,
        "dur": 520,
        "c1": "#D48CFF",
        "c2": "#FF4D7A"
      },
      {
        "k": "swordwave",
        "at": "t",
        "from": "c",
        "to": "t",
        "size": 1.35,
        "dur": 250,
        "c1": "#C79BFF",
        "c2": "#FF4D7A"
      },
      {
        "k": "combo",
        "at": "t",
        "hits": 2,
        "c1": "#D48CFF",
        "c2": "#FF8AB0",
        "scale": 1.5,
        "dur": 220,
        "delay": 100
      },
      {
        "k": "slash",
        "at": "t",
        "c1": "#FF4D7A",
        "c2": "#FFFFFF",
        "angle": 0.5,
        "scale": 1.7,
        "dur": 220,
        "delay": 110
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#D48CFF",
        "c2": "#FF4D7A",
        "size": 1.9,
        "dur": 220,
        "delay": 110
      },
      {
        "k": "drain",
        "at": "t",
        "from": "t",
        "to": "c",
        "n": 7,
        "dur": 520,
        "c1": "#FF4D7A",
        "c2": "#FFFFFF",
        "delay": 120
      },
      {
        "k": "burst",
        "at": "t",
        "n": 12,
        "speed": 2.2,
        "up": 0.9,
        "size": 0.2,
        "dur": 380,
        "delay": 110,
        "c1": "#D48CFF",
        "c2": "#FF4D7A"
      },
      {
        "k": "mist",
        "at": "t",
        "n": 4,
        "r": 0.5,
        "dur": 760,
        "c1": "#7A4B9A",
        "c2": "#FFFFFF",
        "delay": 130,
        "alpha": 0.28
      },
      {
        "k": "ring",
        "at": "t",
        "c1": "#D48CFF",
        "c2": "#FF4D7A",
        "r0": 0.35,
        "r1": 1.2,
        "dur": 380,
        "delay": 110
      }
    ],
    "hits": [
      {
        "k": "slash",
        "at": "t",
        "c1": "#FF8AB0",
        "c2": "#FFFFFF",
        "angle": 0.3,
        "scale": 1,
        "dur": 140
      },
      {
        "k": "burst",
        "at": "t",
        "n": 8,
        "speed": 2.2,
        "up": 0.8,
        "size": 0.18,
        "dur": 300,
        "c1": "#D48CFF",
        "c2": "#FF4D7A"
      },
      {
        "k": "drain",
        "at": "t",
        "from": "t",
        "to": "c",
        "n": 3,
        "dur": 420,
        "c1": "#FF4D7A",
        "c2": "#FFFFFF"
      }
    ],
    "vfx": "보랏빛-핏빛 흡혈 마법진 + 검기·2연 참격 + 대상에서 시전자로 되돌아오는 흡혈 구슬 7개 + 어둠 연기",
    "sfx": {
      "cast": [
        [
          "noise",
          "bandpass",
          700,
          300,
          0.9,
          0.24,
          0.11,
          0
        ],
        [
          "tone",
          "sawtooth",
          150,
          75,
          0.4,
          0.07,
          0.02,
          0.008
        ],
        [
          "tone",
          "sine",
          660,
          330,
          0.3,
          0.05,
          0.14,
          0.008
        ]
      ],
      "hit": [
        [
          "thump",
          90,
          55,
          0.14,
          0.1,
          0
        ],
        [
          "noise",
          "bandpass",
          420,
          0,
          1.2,
          0.09,
          0.1,
          0
        ]
      ]
    }
  },
  "fire_pillar": {
    "name": "불기둥",
    "lunge": false,
    "await": 360,
    "hitstop": 65,
    "shake": {
      "amp": 0.075,
      "ms": 280
    },
    "steps": [
      {
        "k": "circle",
        "at": "t",
        "glyph": "hex",
        "r": 1,
        "dur": 820,
        "c1": "#FF7A2C",
        "c2": "#FFD45C"
      },
      {
        "k": "ring",
        "at": "t",
        "c1": "#FF6B2C",
        "c2": "#FFD45C",
        "r0": 0.35,
        "r1": 1.5,
        "dur": 460,
        "delay": 10
      },
      {
        "k": "wave",
        "at": "t",
        "kind": "rings",
        "c1": "#FF6B2C",
        "c2": "#FFD45C",
        "r1": 1.85,
        "dur": 520,
        "delay": 30
      },
      {
        "k": "pillar",
        "at": "all",
        "width": 0.9,
        "height": 3.2,
        "dur": 620,
        "c1": "#FF6B2C",
        "c2": "#FFF3C4",
        "delay": 40
      },
      {
        "k": "fireball",
        "at": "all",
        "size": 1.3,
        "dur": 560,
        "c1": "#FF6B2C",
        "c2": "#FFD45C",
        "c3": "#FFF3C4",
        "delay": 60
      },
      {
        "k": "embers",
        "at": "all",
        "n": 18,
        "r": 0.7,
        "height": 2.3,
        "dur": 1000,
        "c1": "#FF7A2C",
        "c2": "#FFD45C",
        "delay": 50
      },
      {
        "k": "burst",
        "at": "all",
        "n": 14,
        "speed": 2.6,
        "up": 1.8,
        "size": 0.24,
        "dur": 520,
        "mode": "fountain",
        "delay": 50,
        "c1": "#FF7A2C",
        "c2": "#FFD45C"
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#FF7A2C",
        "c2": "#FFE27A",
        "size": 2.5,
        "dur": 280,
        "delay": 40
      },
      {
        "k": "scorch",
        "at": "all",
        "dur": 860,
        "delay": 80
      },
      {
        "k": "mist",
        "at": "all",
        "n": 4,
        "r": 0.65,
        "dur": 880,
        "c1": "#6A5148",
        "c2": "#FFFFFF",
        "delay": 150,
        "alpha": 0.26
      }
    ],
    "hits": [
      {
        "k": "burst",
        "at": "all",
        "n": 10,
        "speed": 2.6,
        "up": 1.2,
        "size": 0.22,
        "dur": 320,
        "c1": "#FFD45C",
        "c2": "#FFF3C4"
      },
      {
        "k": "flash",
        "at": "all",
        "c1": "#FF7A2C",
        "c2": "#FFE27A",
        "size": 1.6,
        "dur": 200
      },
      {
        "k": "pillar",
        "at": "all",
        "width": 0.6,
        "height": 2.4,
        "dur": 420,
        "c1": "#FF7A2C",
        "c2": "#FFF3C4"
      }
    ],
    "vfx": "육각 화염 마법진 + 십자 범위에 솟구치는 화염 기둥·폭발·불티 분수 + 그을림·연기",
    "sfx": {
      "cast": [
        [
          "noise",
          "lowpass",
          500,
          2200,
          0.8,
          0.45,
          0.15,
          0
        ],
        [
          "tone",
          "sawtooth",
          90,
          260,
          0.4,
          0.07,
          0,
          0.008
        ],
        [
          "shimmer",
          [
            1318.5,
            987.8,
            784
          ],
          0.25,
          0.04,
          0.1,
          0.04
        ]
      ],
      "hit": [
        [
          "noise",
          "lowpass",
          900,
          200,
          1,
          0.2,
          0.12,
          0
        ],
        [
          "thump",
          130,
          50,
          0.15,
          0.09,
          0
        ]
      ]
    }
  },
  "water_blessing": {
    "name": "물의 축복",
    "lunge": false,
    "await": 300,
    "steps": [
      {
        "k": "circle",
        "at": "all",
        "glyph": "circle",
        "r": 0.9,
        "dur": 800,
        "c1": "#9BE0FF",
        "c2": "#7BF29A"
      },
      {
        "k": "ring",
        "at": "t",
        "c1": "#9BE0FF",
        "c2": "#FFFFFF",
        "r0": 0.4,
        "r1": 1.35,
        "dur": 500
      },
      {
        "k": "ring",
        "at": "t",
        "c1": "#7BF29A",
        "c2": "#FFFFFF",
        "r0": 0.6,
        "r1": 1.6,
        "dur": 580,
        "delay": 90
      },
      {
        "k": "wave",
        "at": "t",
        "kind": "rings",
        "c1": "#9BE0FF",
        "c2": "#FFFFFF",
        "r1": 1.8,
        "dur": 520,
        "delay": 20
      },
      {
        "k": "pillar",
        "at": "all",
        "width": 0.78,
        "height": 2.6,
        "dur": 620,
        "c1": "#9BE0FF",
        "c2": "#FFFFFF"
      },
      {
        "k": "pulse",
        "at": "all",
        "r": 1.1,
        "height": 2.4,
        "dur": 720,
        "c1": "#9BE0FF",
        "c2": "#7BF29A",
        "leaves": true
      },
      {
        "k": "aura",
        "at": "all",
        "n": 14,
        "r": 0.58,
        "height": 1.6,
        "dur": 720,
        "mode": "swirl",
        "c1": "#9BE0FF",
        "c2": "#7BF29A",
        "delay": 30
      },
      {
        "k": "rain",
        "at": "all",
        "n": 8,
        "r": 0.62,
        "dur": 600,
        "kind": "bubble",
        "c1": "#CFF4FF",
        "c2": "#FFFFFF",
        "delay": 50
      },
      {
        "k": "sparkle",
        "at": "all",
        "n": 8,
        "r": 0.5,
        "c1": "#CFF4FF",
        "c2": "#7BF29A",
        "dur": 740,
        "delay": 60
      },
      {
        "k": "mist",
        "at": "all",
        "n": 3,
        "r": 0.55,
        "dur": 720,
        "c1": "#BFE9FF",
        "c2": "#FFFFFF",
        "delay": 100,
        "alpha": 0.2
      }
    ],
    "hits": [],
    "vfx": "물결 마법진(아군 전원) + 확산 청록 물결 + 물기둥·오라 펄스 + 거품·별가루·물안개",
    "sfx": {
      "cast": [
        [
          "tone",
          "sine",
          349.2,
          698.5,
          0.35,
          0.065,
          0,
          0.008
        ],
        [
          "arp",
          "sine",
          [
            523.3,
            698.5,
            784,
            1046.5
          ],
          0.065,
          0.26,
          0.045,
          0.06
        ],
        [
          "noise",
          "bandpass",
          1000,
          1800,
          1,
          0.4,
          0.055,
          0.02
        ],
        [
          "bell",
          1396.9,
          0.5,
          0.04,
          0.2
        ]
      ]
    }
  },
  "mass_heal": {
    "name": "집단 치유",
    "lunge": false,
    "await": 320,
    "steps": [
      {
        "k": "circle",
        "at": "all",
        "glyph": "star",
        "r": 0.95,
        "dur": 840,
        "c1": "#FFE9A8",
        "c2": "#7BF29A"
      },
      {
        "k": "ring",
        "at": "t",
        "c1": "#FFD45C",
        "c2": "#7BF29A",
        "r0": 0.4,
        "r1": 1.4,
        "dur": 520
      },
      {
        "k": "wave",
        "at": "t",
        "kind": "rings",
        "c1": "#FFD45C",
        "c2": "#FFFFFF",
        "r1": 1.95,
        "dur": 560,
        "delay": 20
      },
      {
        "k": "pillar",
        "at": "all",
        "width": 0.82,
        "height": 2.8,
        "dur": 640,
        "c1": "#FFE9A8",
        "c2": "#FFFFFF"
      },
      {
        "k": "pulse",
        "at": "all",
        "r": 1.15,
        "height": 2.5,
        "dur": 760,
        "c1": "#FFE9A8",
        "c2": "#7BF29A",
        "leaves": true
      },
      {
        "k": "aura",
        "at": "all",
        "n": 16,
        "r": 0.58,
        "height": 1.7,
        "dur": 740,
        "mode": "rise",
        "c1": "#FFE9A8",
        "c2": "#7BF29A",
        "delay": 30
      },
      {
        "k": "rain",
        "at": "all",
        "n": 10,
        "r": 0.62,
        "dur": 620,
        "kind": "plus",
        "c1": "#FFE27A",
        "c2": "#FFFFFF",
        "delay": 50
      },
      {
        "k": "sparkle",
        "at": "all",
        "n": 10,
        "r": 0.5,
        "c1": "#FFF3C4",
        "c2": "#7BF29A",
        "dur": 780,
        "delay": 60
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#FFE27A",
        "c2": "#FFFFFF",
        "size": 1.7,
        "dur": 280,
        "delay": 40
      }
    ],
    "hits": [],
    "vfx": "금빛 별 마법진(아군 전원) + 대확산 치유 파동 + 쏟아지는 치유 기둥·오라 펄스(잎사귀)·십자 빛가루",
    "sfx": {
      "cast": [
        [
          "arp",
          "sine",
          [
            523.3,
            659.3,
            784,
            1046.5
          ],
          0.06,
          0.28,
          0.055,
          0
        ],
        [
          "arp",
          "triangle",
          [
            784,
            1046.5,
            1318.5
          ],
          0.07,
          0.28,
          0.045,
          0.24
        ],
        [
          "tone",
          "sine",
          261.6,
          0,
          0.6,
          0.05,
          0,
          0.008
        ],
        [
          "bell",
          1568,
          0.6,
          0.045,
          0.3
        ]
      ]
    }
  },
  "rune_mark": {
    "name": "룬 각인",
    "lunge": false,
    "await": 300,
    "hitstop": 40,
    "steps": [
      {
        "k": "circle",
        "at": "c",
        "glyph": "star",
        "r": 0.62,
        "dur": 480,
        "c1": "#FFD45C",
        "c2": "#FFFFFF"
      },
      {
        "k": "ring",
        "at": "c",
        "c1": "#FFD45C",
        "c2": "#FFFFFF",
        "r0": 0.35,
        "r1": 1.1,
        "dur": 380,
        "delay": 10
      },
      {
        "k": "proj",
        "at": "t",
        "from": "c",
        "to": "t",
        "kind": "rune",
        "size": 0.55,
        "dur": 260,
        "arc": 0.45,
        "trail": true,
        "c1": "#FFD45C",
        "c2": "#FFFFFF"
      },
      {
        "k": "circle",
        "at": "t",
        "glyph": "eye",
        "r": 1,
        "dur": 820,
        "c1": "#FFD45C",
        "c2": "#FFFFFF",
        "delay": 205
      },
      {
        "k": "rune",
        "at": "t",
        "glyph": "hex",
        "r": 0.6,
        "dur": 640,
        "c1": "#FFE27A",
        "c2": "#FFD45C",
        "delay": 230,
        "spin": -1.4
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#FFD45C",
        "c2": "#FFFFFF",
        "size": 1.9,
        "dur": 240,
        "delay": 210
      },
      {
        "k": "ring",
        "at": "t",
        "c1": "#FFD45C",
        "c2": "#FFFFFF",
        "r0": 0.35,
        "r1": 1.35,
        "dur": 400,
        "delay": 210
      },
      {
        "k": "rain",
        "at": "t",
        "n": 8,
        "r": 0.65,
        "dur": 580,
        "kind": "rune",
        "c1": "#FFE27A",
        "c2": "#FFFFFF",
        "delay": 230
      },
      {
        "k": "burst",
        "at": "t",
        "n": 12,
        "speed": 2.2,
        "up": 1,
        "size": 0.2,
        "dur": 400,
        "delay": 210,
        "c1": "#FFD45C",
        "c2": "#FFF3C4"
      },
      {
        "k": "sparkle",
        "at": "t",
        "n": 8,
        "r": 0.5,
        "c1": "#FFE27A",
        "c2": "#FFFFFF",
        "dur": 600,
        "delay": 230
      }
    ],
    "hits": [
      {
        "k": "ring",
        "at": "t",
        "c1": "#FFD45C",
        "c2": "#FFFFFF",
        "r0": 0.35,
        "r1": 1.2,
        "dur": 360
      },
      {
        "k": "burst",
        "at": "t",
        "n": 8,
        "speed": 2.2,
        "up": 0.8,
        "size": 0.18,
        "dur": 300,
        "c1": "#FFD45C",
        "c2": "#FFF3C4"
      }
    ],
    "vfx": "금빛 룬 탄환 궤적 → 대상 발밑에 이중 눈·육각 룬 마법진 각인 + 쏟아지는 룬 조각·성광 파동",
    "sfx": {
      "cast": [
        [
          "bell",
          880,
          0.4,
          0.06,
          0
        ],
        [
          "tone",
          "sine",
          1320,
          660,
          0.2,
          0.04,
          0,
          0.008
        ],
        [
          "noise",
          "bandpass",
          2400,
          3200,
          2.5,
          0.2,
          0.05,
          0.24
        ],
        [
          "shimmer",
          [
            1174.7,
            1568
          ],
          0.25,
          0.04,
          0.26,
          0.01
        ]
      ],
      "hit": [
        [
          "bell",
          1318.5,
          0.2,
          0.06,
          0
        ],
        [
          "noise",
          "bandpass",
          2800,
          0,
          1.5,
          0.05,
          0.08,
          0
        ]
      ]
    }
  },
  "pierce_shot": {
    "name": "관통 화살",
    "lunge": false,
    "await": 320,
    "hitstop": 55,
    "shake": {
      "amp": 0.055,
      "ms": 180
    },
    "steps": [
      {
        "k": "circle",
        "at": "c",
        "glyph": "tri",
        "r": 0.64,
        "dur": 500,
        "c1": "#7BD86A",
        "c2": "#FFFFFF"
      },
      {
        "k": "ring",
        "at": "c",
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "r0": 0.35,
        "r1": 1.1,
        "dur": 380,
        "delay": 10
      },
      {
        "k": "streak",
        "at": "t",
        "from": "c",
        "to": "last",
        "width": 0.28,
        "dur": 260,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "delay": 10
      },
      {
        "k": "beam",
        "at": "t",
        "from": "c",
        "to": "last",
        "kind": "beam",
        "width": 0.3,
        "dur": 300,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF"
      },
      {
        "k": "swordwave",
        "at": "t",
        "from": "c",
        "to": "last",
        "size": 1.4,
        "dur": 290,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "delay": 20
      },
      {
        "k": "combo",
        "at": "all",
        "hits": 2,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "scale": 1.4,
        "dur": 220,
        "delay": 140
      },
      {
        "k": "slash",
        "at": "all",
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "angle": 0.35,
        "scale": 1.5,
        "dur": 200,
        "delay": 140
      },
      {
        "k": "burst",
        "at": "all",
        "n": 12,
        "speed": 2.8,
        "up": 0.9,
        "size": 0.2,
        "dur": 400,
        "delay": 140,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF"
      },
      {
        "k": "ring",
        "at": "all",
        "c1": "#7BD86A",
        "c2": "#FFFFFF",
        "r0": 0.35,
        "r1": 1.2,
        "dur": 400,
        "delay": 140
      },
      {
        "k": "leaves",
        "at": "all",
        "n": 10,
        "r": 0.65,
        "height": 1.6,
        "dur": 800,
        "c1": "#7BD86A",
        "c2": "#B7F0C8",
        "delay": 60
      }
    ],
    "hits": [
      {
        "k": "slash",
        "at": "all",
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "angle": 0.25,
        "scale": 1,
        "dur": 150
      },
      {
        "k": "burst",
        "at": "all",
        "n": 8,
        "speed": 2.4,
        "up": 0.8,
        "size": 0.18,
        "dur": 320,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF"
      }
    ],
    "vfx": "바람 마법진 + 직선 3칸을 꿰뚫는 초록 광궤·검기·긴 화살 스트리크 + 관통 충격 섬광·낙엽",
    "sfx": {
      "cast": [
        [
          "pluck",
          280,
          0.12,
          0.09,
          0
        ],
        [
          "noise",
          "bandpass",
          2400,
          4600,
          1.6,
          0.28,
          0.1,
          0.02
        ],
        [
          "tone",
          "sine",
          1400,
          2800,
          0.24,
          0.045,
          0.02,
          0.008
        ],
        [
          "noise",
          "highpass",
          5000,
          6500,
          1.2,
          0.1,
          0.06,
          0.16
        ]
      ],
      "hit": [
        [
          "noise",
          "highpass",
          4200,
          5500,
          1.2,
          0.06,
          0.09,
          0
        ]
      ]
    }
  },
  "arrow_rain": {
    "name": "화살비",
    "lunge": false,
    "await": 340,
    "hitstop": 45,
    "shake": {
      "amp": 0.06,
      "ms": 220
    },
    "steps": [
      {
        "k": "circle",
        "at": "t",
        "glyph": "tri",
        "r": 1,
        "dur": 760,
        "c1": "#7BD86A",
        "c2": "#FFFFFF"
      },
      {
        "k": "ring",
        "at": "t",
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "r0": 0.35,
        "r1": 1.45,
        "dur": 460,
        "delay": 20
      },
      {
        "k": "wave",
        "at": "t",
        "kind": "rings",
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "r1": 1.65,
        "dur": 480,
        "delay": 40
      },
      {
        "k": "rain",
        "at": "t",
        "n": 20,
        "r": 0.95,
        "dur": 620,
        "kind": "arrow",
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "delay": 40
      },
      {
        "k": "rain",
        "at": "t",
        "n": 12,
        "r": 0.7,
        "dur": 560,
        "kind": "arrow",
        "c1": "#FFE9B0",
        "c2": "#FFFFFF",
        "delay": 150
      },
      {
        "k": "combo",
        "at": "t",
        "hits": 2,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "scale": 1.3,
        "dur": 220,
        "delay": 220
      },
      {
        "k": "burst",
        "at": "t",
        "n": 14,
        "speed": 2.6,
        "up": 1,
        "size": 0.2,
        "dur": 460,
        "delay": 220,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF"
      },
      {
        "k": "leaves",
        "at": "t",
        "n": 10,
        "r": 0.7,
        "height": 1.5,
        "dur": 800,
        "c1": "#7BD86A",
        "c2": "#B7F0C8",
        "delay": 120
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "size": 2,
        "dur": 260,
        "delay": 200
      },
      {
        "k": "mist",
        "at": "t",
        "n": 4,
        "r": 0.6,
        "dur": 760,
        "c1": "#C8C2A8",
        "c2": "#FFFFFF",
        "delay": 220,
        "alpha": 0.22
      }
    ],
    "hits": [
      {
        "k": "slash",
        "at": "t",
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "angle": 0.3,
        "scale": 0.95,
        "dur": 140
      },
      {
        "k": "burst",
        "at": "t",
        "n": 7,
        "speed": 2.4,
        "up": 0.8,
        "size": 0.18,
        "dur": 300,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF"
      }
    ],
    "vfx": "바람 마법진 + 반경에 쏟아지는 화살 32발(2파) + 먼지·낙엽·충격 고리·명중 섬광",
    "sfx": {
      "cast": [
        [
          "noise",
          "highpass",
          5000,
          7000,
          1,
          0.08,
          0.07,
          0
        ],
        [
          "noise",
          "bandpass",
          3200,
          2400,
          1.2,
          0.12,
          0.08,
          0.1
        ],
        [
          "noise",
          "bandpass",
          2800,
          2000,
          1.2,
          0.12,
          0.08,
          0.2
        ],
        [
          "noise",
          "bandpass",
          2400,
          1600,
          1.2,
          0.14,
          0.09,
          0.3
        ],
        [
          "thump",
          110,
          60,
          0.12,
          0.07,
          0.34
        ]
      ],
      "hit": [
        [
          "noise",
          "bandpass",
          2000,
          1000,
          1.3,
          0.06,
          0.09,
          0
        ],
        [
          "pluck",
          290,
          0.06,
          0.06,
          0
        ]
      ]
    }
  },
  "tempest_lance": {
    "name": "폭풍 창격",
    "lunge": false,
    "await": 340,
    "hitstop": 65,
    "shake": {
      "amp": 0.08,
      "ms": 280
    },
    "steps": [
      {
        "k": "circle",
        "at": "c",
        "glyph": "tri",
        "r": 0.68,
        "dur": 540,
        "c1": "#7FE0FF",
        "c2": "#FFFFFF"
      },
      {
        "k": "ring",
        "at": "c",
        "c1": "#7FE0FF",
        "c2": "#FFFFFF",
        "r0": 0.35,
        "r1": 1.15,
        "dur": 400,
        "delay": 10
      },
      {
        "k": "beam",
        "at": "t",
        "from": "c",
        "to": "last",
        "kind": "zigzag",
        "width": 0.32,
        "dur": 300,
        "c1": "#7FE0FF",
        "c2": "#FFFFFF"
      },
      {
        "k": "streak",
        "at": "t",
        "from": "c",
        "to": "last",
        "width": 0.24,
        "dur": 240,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "delay": 10
      },
      {
        "k": "swordwave",
        "at": "t",
        "from": "c",
        "to": "last",
        "size": 1.45,
        "dur": 290,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "delay": 20
      },
      {
        "k": "wave",
        "at": "c",
        "kind": "chevron",
        "dir": "c2last",
        "r1": 1.55,
        "dur": 320,
        "c1": "#7FE0FF",
        "c2": "#FFFFFF",
        "delay": 30
      },
      {
        "k": "lightning",
        "at": "t",
        "branches": 4,
        "width": 0.26,
        "dur": 360,
        "c1": "#9BE8FF",
        "c2": "#FFFFFF",
        "delay": 60
      },
      {
        "k": "lightning",
        "at": "last",
        "branches": 3,
        "width": 0.22,
        "dur": 320,
        "c1": "#9BE8FF",
        "c2": "#FFFFFF",
        "delay": 90
      },
      {
        "k": "arc",
        "at": "t",
        "from": "c",
        "to": "last",
        "n": 4,
        "width": 0.18,
        "dur": 260,
        "c1": "#9BE8FF",
        "c2": "#FFFFFF",
        "delay": 40
      },
      {
        "k": "combo",
        "at": "all",
        "hits": 2,
        "c1": "#7FE0FF",
        "c2": "#FFFFFF",
        "scale": 1.4,
        "dur": 220,
        "delay": 160
      },
      {
        "k": "burst",
        "at": "all",
        "n": 14,
        "speed": 3,
        "up": 1.1,
        "size": 0.2,
        "dur": 440,
        "delay": 160,
        "c1": "#9BE8FF",
        "c2": "#FFFFFF"
      },
      {
        "k": "ring",
        "at": "all",
        "c1": "#7FE0FF",
        "c2": "#FFFFFF",
        "r0": 0.35,
        "r1": 1.25,
        "dur": 400,
        "delay": 160
      },
      {
        "k": "leaves",
        "at": "all",
        "n": 12,
        "r": 0.7,
        "height": 1.7,
        "dur": 800,
        "c1": "#7BD86A",
        "c2": "#B7F0C8",
        "delay": 60
      },
      {
        "k": "scorch",
        "at": "t",
        "dur": 760,
        "delay": 100
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#9BE8FF",
        "c2": "#FFFFFF",
        "size": 2.2,
        "dur": 240,
        "delay": 80
      }
    ],
    "hits": [
      {
        "k": "lightning",
        "at": "all",
        "branches": 2,
        "width": 0.2,
        "dur": 300,
        "c1": "#9BE8FF",
        "c2": "#FFFFFF"
      },
      {
        "k": "burst",
        "at": "all",
        "n": 10,
        "speed": 2.8,
        "up": 1,
        "size": 0.2,
        "dur": 320,
        "c1": "#9BE8FF",
        "c2": "#FFFFFF"
      },
      {
        "k": "slash",
        "at": "all",
        "c1": "#7FE0FF",
        "c2": "#FFFFFF",
        "angle": 0.2,
        "scale": 1,
        "dur": 140
      }
    ],
    "vfx": "폭풍 마법진 + 지그재그 광궤·바람 검기 → 직선 경로에 갈라지는 성뢰(천둥 번개)·전격 아크·그을림·낙엽 폭풍",
    "sfx": {
      "cast": [
        [
          "thump",
          90,
          55,
          0.2,
          0.1,
          0.02
        ],
        [
          "noise",
          "lowpass",
          3000,
          400,
          0.9,
          0.4,
          0.13,
          0
        ],
        [
          "noise",
          "bandpass",
          1500,
          3000,
          1,
          0.3,
          0.08,
          0.06
        ],
        [
          "shimmer",
          [
            1174.7,
            987.8,
            1318.5
          ],
          0.25,
          0.04,
          0.08,
          0.06
        ]
      ],
      "hit": [
        [
          "noise",
          "lowpass",
          1200,
          300,
          1,
          0.12,
          0.11,
          0
        ],
        [
          "thump",
          100,
          50,
          0.14,
          0.09,
          0
        ]
      ]
    }
  },
  "dawn_lance": {
    "name": "섬광 창격",
    "lunge": false,
    "await": 320,
    "hitstop": 65,
    "shake": {
      "amp": 0.06,
      "ms": 220
    },
    "steps": [
      {
        "k": "circle",
        "at": "c",
        "glyph": "star",
        "r": 0.68,
        "dur": 540,
        "c1": "#FFE27A",
        "c2": "#FFFFFF"
      },
      {
        "k": "ring",
        "at": "c",
        "c1": "#FFE27A",
        "c2": "#FFFFFF",
        "r0": 0.35,
        "r1": 1.15,
        "dur": 400,
        "delay": 10
      },
      {
        "k": "streak",
        "at": "t",
        "from": "c",
        "to": "t",
        "width": 0.3,
        "dur": 250,
        "c1": "#FFF3C4",
        "c2": "#FFFFFF",
        "delay": 10
      },
      {
        "k": "beam",
        "at": "t",
        "from": "c",
        "to": "t",
        "kind": "beam",
        "width": 0.32,
        "dur": 280,
        "c1": "#FFF3C4",
        "c2": "#FFFFFF"
      },
      {
        "k": "swordwave",
        "at": "t",
        "from": "c",
        "to": "t",
        "size": 1.5,
        "dur": 280,
        "c1": "#FFE27A",
        "c2": "#FFFFFF",
        "delay": 20
      },
      {
        "k": "lightning",
        "at": "t",
        "branches": 2,
        "width": 0.2,
        "dur": 300,
        "c1": "#FFF1B0",
        "c2": "#FFFFFF",
        "delay": 60
      },
      {
        "k": "flash",
        "at": "c",
        "c1": "#FFE27A",
        "c2": "#FFFFFF",
        "size": 1.8,
        "dur": 240,
        "delay": 30
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#FFE27A",
        "c2": "#FFFFFF",
        "size": 2.4,
        "dur": 260,
        "delay": 100
      },
      {
        "k": "combo",
        "at": "t",
        "hits": 2,
        "c1": "#FFE27A",
        "c2": "#FFFFFF",
        "scale": 1.5,
        "dur": 220,
        "delay": 110
      },
      {
        "k": "wave",
        "at": "t",
        "kind": "rings",
        "c1": "#FFE27A",
        "c2": "#FFFFFF",
        "r1": 1.6,
        "dur": 480,
        "delay": 100
      },
      {
        "k": "burst",
        "at": "t",
        "n": 16,
        "speed": 2.6,
        "up": 1.4,
        "size": 0.22,
        "dur": 440,
        "delay": 110,
        "c1": "#FFE27A",
        "c2": "#FFF3C4"
      },
      {
        "k": "sparkle",
        "at": "t",
        "n": 10,
        "r": 0.5,
        "c1": "#FFF3C4",
        "c2": "#FFFFFF",
        "dur": 560,
        "delay": 110
      },
      {
        "k": "pulse",
        "at": "t",
        "r": 1.15,
        "height": 2.2,
        "dur": 520,
        "c1": "#FFE27A",
        "c2": "#FFF3C4",
        "delay": 100
      }
    ],
    "hits": [
      {
        "k": "flash",
        "at": "t",
        "c1": "#FFE27A",
        "c2": "#FFFFFF",
        "size": 1.5,
        "dur": 200
      },
      {
        "k": "burst",
        "at": "t",
        "n": 9,
        "speed": 2.4,
        "up": 1,
        "size": 0.18,
        "dur": 300,
        "c1": "#FFF3C4",
        "c2": "#FFE27A"
      },
      {
        "k": "sparkle",
        "at": "t",
        "n": 4,
        "r": 0.5,
        "c1": "#FFFFFF",
        "c2": "#FFE27A",
        "dur": 340
      }
    ],
    "vfx": "새벽빛 마법진 + 백금색 섬광 창 궤적·검기 + 시전자·대상 양쪽 별섬광·성광 파문·상승 빛기둥",
    "sfx": {
      "cast": [
        [
          "arp",
          "sine",
          [
            784,
            987.8,
            1318.5,
            1568,
            2093
          ],
          0.03,
          0.22,
          0.05,
          0
        ],
        [
          "noise",
          "highpass",
          4500,
          7500,
          0.8,
          0.24,
          0.09,
          0
        ],
        [
          "tone",
          "sine",
          1046.5,
          2093,
          0.24,
          0.05,
          0,
          0.008
        ]
      ],
      "hit": [
        [
          "bell",
          2093,
          0.22,
          0.06,
          0
        ],
        [
          "noise",
          "highpass",
          5500,
          0,
          1,
          0.05,
          0.08,
          0
        ]
      ]
    }
  },
  "club_smash": {
    "name": "몽둥이 치기",
    "lunge": true,
    "await": 300,
    "hitstop": 75,
    "shake": {
      "amp": 0.09,
      "ms": 260
    },
    "steps": [
      {
        "k": "wave",
        "at": "c",
        "kind": "rings",
        "c1": "#E9C48A",
        "c2": "#FFFFFF",
        "r1": 1.35,
        "dur": 360
      },
      {
        "k": "wave",
        "at": "c",
        "kind": "chevron",
        "dir": "c2t",
        "r1": 1.5,
        "dur": 300,
        "c1": "#E9C48A",
        "c2": "#FFF3D6"
      },
      {
        "k": "combo",
        "at": "t",
        "hits": 1,
        "c1": "#FFE0A8",
        "c2": "#FFFFFF",
        "scale": 1.7,
        "dur": 220,
        "delay": 80,
        "angle": 0.9
      },
      {
        "k": "slash",
        "at": "t",
        "c1": "#E9C48A",
        "c2": "#FFF3D6",
        "angle": 0.9,
        "scale": 1.8,
        "dur": 220,
        "delay": 80
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#FFE0A8",
        "c2": "#FFF3D6",
        "size": 2,
        "dur": 220,
        "delay": 80
      },
      {
        "k": "ring",
        "at": "t",
        "c1": "#E9C48A",
        "c2": "#FFFFFF",
        "r0": 0.4,
        "r1": 1.45,
        "dur": 440,
        "delay": 80
      },
      {
        "k": "wave",
        "at": "t",
        "kind": "rings",
        "c1": "#C98F4E",
        "c2": "#FFF3D6",
        "r1": 1.6,
        "dur": 480,
        "delay": 100
      },
      {
        "k": "burst",
        "at": "t",
        "n": 16,
        "speed": 2.6,
        "up": 1.2,
        "size": 0.26,
        "dur": 480,
        "delay": 80,
        "c1": "#E9C48A",
        "c2": "#8B6B45"
      },
      {
        "k": "mist",
        "at": "t",
        "n": 6,
        "r": 0.65,
        "dur": 820,
        "c1": "#A98B62",
        "c2": "#FFFFFF",
        "delay": 100,
        "alpha": 0.3
      },
      {
        "k": "scorch",
        "at": "t",
        "dur": 640,
        "delay": 100,
        "c1": "#E9C48A"
      }
    ],
    "hits": [
      {
        "k": "burst",
        "at": "t",
        "n": 10,
        "speed": 2.6,
        "up": 0.9,
        "size": 0.22,
        "dur": 320,
        "c1": "#E9C48A",
        "c2": "#8B6B45"
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#FFE0A8",
        "c2": "#FFF3D6",
        "size": 1.5,
        "dur": 200
      }
    ],
    "vfx": "흙먼지 완충 고리·셰브런 + 큰 참격 충격 + 튀어 오르는 돌·흙 파편·먼지 연기·균열 그을림",
    "sfx": {
      "cast": [
        [
          "thump",
          100,
          42,
          0.22,
          0.16,
          0
        ],
        [
          "noise",
          "lowpass",
          520,
          160,
          1,
          0.18,
          0.14,
          0
        ],
        [
          "pluck",
          120,
          0.14,
          0.09,
          0
        ]
      ],
      "hit": [
        [
          "thump",
          120,
          50,
          0.16,
          0.12,
          0
        ],
        [
          "noise",
          "bandpass",
          300,
          0,
          1,
          0.08,
          0.1,
          0
        ]
      ]
    }
  },
  "spear_thrust": {
    "name": "찌르기",
    "lunge": true,
    "await": 290,
    "hitstop": 40,
    "shake": {
      "amp": 0.04,
      "ms": 140
    },
    "steps": [
      {
        "k": "ring",
        "at": "c",
        "c1": "#FFE08A",
        "c2": "#FFFFFF",
        "r0": 0.3,
        "r1": 1,
        "dur": 320
      },
      {
        "k": "streak",
        "at": "t",
        "from": "c",
        "to": "t",
        "width": 0.24,
        "dur": 230,
        "c1": "#FFE9B0",
        "c2": "#FFFFFF"
      },
      {
        "k": "swordwave",
        "at": "t",
        "from": "c",
        "to": "t",
        "size": 1.15,
        "dur": 240,
        "c1": "#FFE9B0",
        "c2": "#FFFFFF"
      },
      {
        "k": "combo",
        "at": "t",
        "hits": 1,
        "c1": "#FFE9B0",
        "c2": "#FFFFFF",
        "scale": 1.2,
        "dur": 190,
        "delay": 100
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#FFF3C4",
        "c2": "#FFFFFF",
        "size": 1.5,
        "dur": 200,
        "delay": 100
      },
      {
        "k": "burst",
        "at": "t",
        "n": 9,
        "speed": 2.4,
        "up": 0.7,
        "size": 0.18,
        "dur": 320,
        "delay": 100,
        "c1": "#FFE9B0",
        "c2": "#FFFFFF"
      },
      {
        "k": "sparkle",
        "at": "t",
        "n": 4,
        "r": 0.5,
        "c1": "#FFFFFF",
        "c2": "#FFE9B0",
        "dur": 360,
        "delay": 110
      }
    ],
    "hits": [
      {
        "k": "slash",
        "at": "t",
        "c1": "#FFFFFF",
        "c2": "#FFFFFF",
        "angle": 1.57,
        "scale": 0.85,
        "dur": 130
      },
      {
        "k": "burst",
        "at": "t",
        "n": 6,
        "speed": 2.2,
        "up": 0.6,
        "size": 0.16,
        "dur": 280,
        "c1": "#FFE9B0",
        "c2": "#FFFFFF"
      }
    ],
    "vfx": "가늘고 긴 창끝 스트리크·검기 한 줄 + 꿰뚫림 섬광·작은 창 스파크",
    "sfx": {
      "cast": [
        [
          "noise",
          "bandpass",
          3600,
          2400,
          1.6,
          0.12,
          0.1,
          0
        ],
        [
          "tone",
          "sine",
          1800,
          900,
          0.08,
          0.04,
          0,
          0.008
        ],
        [
          "pluck",
          360,
          0.06,
          0.05,
          0
        ]
      ],
      "hit": [
        [
          "noise",
          "bandpass",
          3000,
          2200,
          1.8,
          0.05,
          0.1,
          0
        ],
        [
          "tone",
          "triangle",
          600,
          400,
          0.05,
          0.05,
          0,
          0.008
        ]
      ]
    }
  },
  "cult_arrow": {
    "name": "저주 화살",
    "lunge": false,
    "await": 300,
    "hitstop": 45,
    "steps": [
      {
        "k": "circle",
        "at": "c",
        "glyph": "eye",
        "r": 0.62,
        "dur": 460,
        "c1": "#C79BFF",
        "c2": "#FF4D7A"
      },
      {
        "k": "ring",
        "at": "c",
        "c1": "#C79BFF",
        "c2": "#FFFFFF",
        "r0": 0.35,
        "r1": 1.1,
        "dur": 380,
        "delay": 10
      },
      {
        "k": "proj",
        "at": "t",
        "from": "c",
        "to": "t",
        "kind": "skull",
        "size": 0.58,
        "dur": 260,
        "arc": 0.45,
        "trail": true,
        "c1": "#C79BFF",
        "c2": "#FF8AB0"
      },
      {
        "k": "arc",
        "at": "t",
        "from": "c",
        "to": "t",
        "n": 2,
        "width": 0.15,
        "dur": 230,
        "c1": "#C79BFF",
        "c2": "#FF8AB0",
        "delay": 110
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#C79BFF",
        "c2": "#FF8AB0",
        "size": 1.8,
        "dur": 220,
        "delay": 205
      },
      {
        "k": "ring",
        "at": "t",
        "c1": "#C79BFF",
        "c2": "#FF4D7A",
        "r0": 0.35,
        "r1": 1.3,
        "dur": 400,
        "delay": 205
      },
      {
        "k": "burst",
        "at": "t",
        "n": 12,
        "speed": 2.2,
        "up": 0.9,
        "size": 0.2,
        "dur": 400,
        "delay": 205,
        "c1": "#C79BFF",
        "c2": "#FF4D7A"
      },
      {
        "k": "mist",
        "at": "t",
        "n": 4,
        "r": 0.5,
        "dur": 800,
        "c1": "#6A4A9A",
        "c2": "#FFFFFF",
        "delay": 220,
        "alpha": 0.3
      },
      {
        "k": "sparkle",
        "at": "t",
        "n": 6,
        "r": 0.5,
        "c1": "#C79BFF",
        "c2": "#FF8AB0",
        "dur": 480,
        "delay": 210
      }
    ],
    "hits": [
      {
        "k": "slash",
        "at": "t",
        "c1": "#FF8AB0",
        "c2": "#FFFFFF",
        "angle": 0.25,
        "scale": 0.9,
        "dur": 140
      },
      {
        "k": "burst",
        "at": "t",
        "n": 7,
        "speed": 2.2,
        "up": 0.8,
        "size": 0.18,
        "dur": 300,
        "c1": "#C79BFF",
        "c2": "#FF4D7A"
      }
    ],
    "vfx": "보랏빛 저주 마법진 + 해골 화살 궤적·전격 아크 + 어둠 연기 파동·저주 파열",
    "sfx": {
      "cast": [
        [
          "pluck",
          190,
          0.14,
          0.09,
          0
        ],
        [
          "tone",
          "sine",
          520,
          260,
          0.25,
          0.05,
          0.02,
          0.008
        ],
        [
          "noise",
          "bandpass",
          600,
          380,
          1.2,
          0.24,
          0.08,
          0.03
        ]
      ],
      "hit": [
        [
          "tone",
          "sine",
          220,
          160,
          0.12,
          0.07,
          0,
          0.008
        ],
        [
          "noise",
          "bandpass",
          500,
          0,
          1.2,
          0.08,
          0.09,
          0
        ]
      ]
    }
  },
  "axe_chop": {
    "name": "도끼 베기",
    "lunge": true,
    "await": 300,
    "hitstop": 65,
    "shake": {
      "amp": 0.07,
      "ms": 220
    },
    "steps": [
      {
        "k": "circle",
        "at": "c",
        "glyph": "tri",
        "r": 0.6,
        "dur": 460,
        "c1": "#FFB15C",
        "c2": "#FFD45C"
      },
      {
        "k": "swordwave",
        "at": "t",
        "from": "c",
        "to": "t",
        "size": 1.4,
        "dur": 250,
        "c1": "#FFB15C",
        "c2": "#FFE9B0"
      },
      {
        "k": "combo",
        "at": "t",
        "hits": 2,
        "c1": "#FFB15C",
        "c2": "#FFE9B0",
        "scale": 1.7,
        "dur": 230,
        "delay": 90,
        "angle": 0.7
      },
      {
        "k": "slash",
        "at": "t",
        "c1": "#FF9A4A",
        "c2": "#FFF3D6",
        "angle": 0.7,
        "scale": 1.9,
        "dur": 230,
        "delay": 100
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#FFB15C",
        "c2": "#FFF3D6",
        "size": 2,
        "dur": 220,
        "delay": 100
      },
      {
        "k": "ring",
        "at": "t",
        "c1": "#FFB15C",
        "c2": "#FFD45C",
        "r0": 0.4,
        "r1": 1.4,
        "dur": 420,
        "delay": 100
      },
      {
        "k": "burst",
        "at": "t",
        "n": 14,
        "speed": 2.6,
        "up": 1,
        "size": 0.22,
        "dur": 420,
        "delay": 100,
        "c1": "#FFB15C",
        "c2": "#FFE9B0"
      },
      {
        "k": "sparkle",
        "at": "t",
        "n": 6,
        "r": 0.5,
        "c1": "#FFE9B0",
        "c2": "#FFFFFF",
        "dur": 460,
        "delay": 110
      }
    ],
    "hits": [
      {
        "k": "slash",
        "at": "t",
        "c1": "#FFF3D6",
        "c2": "#FFFFFF",
        "angle": 0.5,
        "scale": 1.05,
        "dur": 140
      },
      {
        "k": "burst",
        "at": "t",
        "n": 8,
        "speed": 2.4,
        "up": 0.8,
        "size": 0.18,
        "dur": 300,
        "c1": "#FFB15C",
        "c2": "#FFE9B0"
      }
    ],
    "vfx": "묵직한 주황-적동색 검기·대형 2연 참격 + 톱니 철편 스파크·충격 고리·별섬광",
    "sfx": {
      "cast": [
        [
          "noise",
          "bandpass",
          1400,
          600,
          0.9,
          0.2,
          0.12,
          0
        ],
        [
          "tone",
          "sawtooth",
          260,
          120,
          0.14,
          0.06,
          0,
          0.008
        ],
        [
          "noise",
          "lowpass",
          600,
          300,
          1,
          0.1,
          0.08,
          0.06
        ]
      ],
      "hit": [
        [
          "thump",
          130,
          60,
          0.13,
          0.12,
          0
        ],
        [
          "noise",
          "bandpass",
          900,
          500,
          1,
          0.08,
          0.11,
          0
        ]
      ]
    }
  },
  "bite": {
    "name": "물어뜯기",
    "lunge": true,
    "await": 270,
    "hitstop": 40,
    "steps": [
      {
        "k": "swordwave",
        "at": "t",
        "from": "c",
        "to": "t",
        "size": 1,
        "dur": 220,
        "c1": "#FFE8E8",
        "c2": "#FFFFFF"
      },
      {
        "k": "combo",
        "at": "t",
        "hits": 2,
        "c1": "#FFE8E8",
        "c2": "#FFB0B0",
        "scale": 1.3,
        "dur": 200,
        "delay": 70,
        "angle": 0.4
      },
      {
        "k": "slash",
        "at": "t",
        "c1": "#FFFFFF",
        "c2": "#FFD0D0",
        "angle": 0.4,
        "scale": 1.5,
        "dur": 200,
        "delay": 80
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#FFE8E8",
        "c2": "#FFFFFF",
        "size": 1.4,
        "dur": 190,
        "delay": 80
      },
      {
        "k": "burst",
        "at": "t",
        "n": 10,
        "speed": 2.4,
        "up": 0.7,
        "size": 0.18,
        "dur": 320,
        "delay": 80,
        "c1": "#FFFFFF",
        "c2": "#FFB0B0"
      },
      {
        "k": "sparkle",
        "at": "t",
        "n": 4,
        "r": 0.5,
        "c1": "#FFFFFF",
        "c2": "#FFD0D0",
        "dur": 340,
        "delay": 90
      }
    ],
    "hits": [
      {
        "k": "slash",
        "at": "t",
        "c1": "#FFFFFF",
        "c2": "#FFFFFF",
        "angle": 0.3,
        "scale": 0.9,
        "dur": 130
      },
      {
        "k": "burst",
        "at": "t",
        "n": 6,
        "speed": 2.2,
        "up": 0.6,
        "size": 0.16,
        "dur": 280,
        "c1": "#FFFFFF",
        "c2": "#FFB0B0"
      }
    ],
    "vfx": "짧은 흰 송곳니 2연 베기 + 흰-분홍 스파크·물어뜯긴 충격 섬광",
    "sfx": {
      "cast": [
        [
          "noise",
          "bandpass",
          1700,
          900,
          1.6,
          0.07,
          0.13,
          0
        ],
        [
          "noise",
          "bandpass",
          1500,
          800,
          1.6,
          0.08,
          0.12,
          0.07
        ],
        [
          "tone",
          "sawtooth",
          140,
          90,
          0.12,
          0.06,
          0.02,
          0.008
        ]
      ],
      "hit": [
        [
          "noise",
          "bandpass",
          1200,
          0,
          1.6,
          0.05,
          0.11,
          0
        ],
        [
          "thump",
          170,
          90,
          0.06,
          0.07,
          0
        ]
      ]
    }
  },
  "claw_strike": {
    "name": "검은발톱",
    "lunge": true,
    "await": 300,
    "hitstop": 50,
    "steps": [
      {
        "k": "circle",
        "at": "c",
        "glyph": "eye",
        "r": 0.55,
        "dur": 440,
        "c1": "#D48CFF",
        "c2": "#FF8AB0"
      },
      {
        "k": "swordwave",
        "at": "t",
        "from": "c",
        "to": "t",
        "size": 1.25,
        "dur": 240,
        "c1": "#D48CFF",
        "c2": "#FF8AB0"
      },
      {
        "k": "combo",
        "at": "t",
        "hits": 3,
        "c1": "#D48CFF",
        "c2": "#FF8AB0",
        "scale": 1.45,
        "dur": 220,
        "delay": 80,
        "angle": 0.5
      },
      {
        "k": "slash",
        "at": "t",
        "c1": "#D48CFF",
        "c2": "#FFD0E0",
        "angle": -0.2,
        "scale": 1.5,
        "dur": 210,
        "delay": 90
      },
      {
        "k": "slash",
        "at": "t",
        "c1": "#FF8AB0",
        "c2": "#FFFFFF",
        "angle": 0.5,
        "scale": 1.5,
        "dur": 210,
        "delay": 135
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#D48CFF",
        "c2": "#FF8AB0",
        "size": 1.6,
        "dur": 210,
        "delay": 90
      },
      {
        "k": "burst",
        "at": "t",
        "n": 12,
        "speed": 2.6,
        "up": 0.8,
        "size": 0.2,
        "dur": 360,
        "delay": 90,
        "c1": "#D48CFF",
        "c2": "#FF8AB0"
      },
      {
        "k": "mist",
        "at": "t",
        "n": 3,
        "r": 0.45,
        "dur": 720,
        "c1": "#5A3A7A",
        "c2": "#FFFFFF",
        "delay": 110,
        "alpha": 0.26
      }
    ],
    "hits": [
      {
        "k": "slash",
        "at": "t",
        "c1": "#FF8AB0",
        "c2": "#FFFFFF",
        "angle": 0.5,
        "scale": 1,
        "dur": 140
      },
      {
        "k": "burst",
        "at": "t",
        "n": 7,
        "speed": 2.4,
        "up": 0.7,
        "size": 0.18,
        "dur": 300,
        "c1": "#D48CFF",
        "c2": "#FF8AB0"
      }
    ],
    "vfx": "평행한 보랏빛-핏빛 할퀴기 3줄 + 3연 연타 스파크·어두운 잔불꽃·검은 연기",
    "sfx": {
      "cast": [
        [
          "noise",
          "bandpass",
          2200,
          1100,
          1.8,
          0.05,
          0.11,
          0
        ],
        [
          "noise",
          "bandpass",
          2000,
          1000,
          1.8,
          0.05,
          0.11,
          0.055
        ],
        [
          "noise",
          "bandpass",
          1800,
          900,
          1.8,
          0.06,
          0.12,
          0.11
        ],
        [
          "tone",
          "sawtooth",
          120,
          80,
          0.16,
          0.05,
          0.02,
          0.008
        ]
      ],
      "hit": [
        [
          "noise",
          "bandpass",
          1700,
          0,
          1.7,
          0.05,
          0.1,
          0
        ],
        [
          "tone",
          "sawtooth",
          160,
          100,
          0.06,
          0.05,
          0,
          0.008
        ]
      ]
    }
  },
  "whirlwind": {
    "name": "회오리 베기",
    "lunge": false,
    "await": 340,
    "hitstop": 55,
    "shake": {
      "amp": 0.07,
      "ms": 240
    },
    "steps": [
      {
        "k": "circle",
        "at": "c",
        "glyph": "tri",
        "r": 0.95,
        "dur": 760,
        "c1": "#DCEBFF",
        "c2": "#9ED0FF"
      },
      {
        "k": "wave",
        "at": "c",
        "kind": "swirl",
        "c1": "#DCEBFF",
        "c2": "#FFFFFF",
        "r1": 1.65,
        "dur": 520
      },
      {
        "k": "wave",
        "at": "c",
        "kind": "rings",
        "c1": "#9ED0FF",
        "c2": "#FFFFFF",
        "r1": 1.85,
        "dur": 560,
        "delay": 40
      },
      {
        "k": "combo",
        "at": "all",
        "hits": 3,
        "c1": "#DCEBFF",
        "c2": "#FFFFFF",
        "scale": 1.5,
        "dur": 240,
        "delay": 60,
        "angle": 0.4
      },
      {
        "k": "slash",
        "at": "c",
        "c1": "#DCEBFF",
        "c2": "#FFFFFF",
        "angle": 0.2,
        "scale": 1.7,
        "dur": 220,
        "delay": 20
      },
      {
        "k": "slash",
        "at": "c",
        "c1": "#9ED0FF",
        "c2": "#FFFFFF",
        "angle": 2.2,
        "scale": 1.7,
        "dur": 220,
        "delay": 60
      },
      {
        "k": "aura",
        "at": "c",
        "n": 16,
        "r": 0.85,
        "height": 1.7,
        "dur": 620,
        "mode": "swirl",
        "c1": "#DCEBFF",
        "c2": "#9ED0FF",
        "delay": 30
      },
      {
        "k": "burst",
        "at": "all",
        "n": 14,
        "speed": 2.8,
        "up": 1,
        "size": 0.2,
        "dur": 420,
        "delay": 100,
        "c1": "#DCEBFF",
        "c2": "#FFFFFF"
      },
      {
        "k": "ring",
        "at": "c",
        "c1": "#9ED0FF",
        "c2": "#FFFFFF",
        "r0": 0.4,
        "r1": 1.55,
        "dur": 460,
        "delay": 30
      },
      {
        "k": "sparkle",
        "at": "all",
        "n": 6,
        "r": 0.5,
        "c1": "#DCEBFF",
        "c2": "#FFFFFF",
        "dur": 480,
        "delay": 120
      }
    ],
    "hits": [
      {
        "k": "slash",
        "at": "all",
        "c1": "#FFFFFF",
        "c2": "#FFFFFF",
        "angle": 0.9,
        "scale": 1.05,
        "dur": 140
      },
      {
        "k": "burst",
        "at": "all",
        "n": 8,
        "speed": 2.6,
        "up": 0.8,
        "size": 0.18,
        "dur": 300,
        "c1": "#DCEBFF",
        "c2": "#FFFFFF"
      }
    ],
    "vfx": "시전자 주위 360° 회오리 마법진 + 은청색 회오리 참격·3연 연타 + 확산 고리·회전 기류·스파크",
    "sfx": {
      "cast": [
        [
          "noise",
          "bandpass",
          2000,
          3600,
          1,
          0.14,
          0.09,
          0
        ],
        [
          "noise",
          "bandpass",
          2400,
          4200,
          1,
          0.14,
          0.09,
          0.11
        ],
        [
          "noise",
          "bandpass",
          2800,
          4800,
          1,
          0.14,
          0.09,
          0.22
        ],
        [
          "tone",
          "sine",
          700,
          1000,
          0.3,
          0.045,
          0.02,
          0.008
        ],
        [
          "shimmer",
          [
            1174.7,
            1568
          ],
          0.25,
          0.035,
          0.15,
          0.02
        ]
      ],
      "hit": [
        [
          "noise",
          "bandpass",
          3000,
          0,
          1.2,
          0.06,
          0.09,
          0
        ]
      ]
    }
  },
  "dark_bolt": {
    "name": "어둠 화살",
    "lunge": false,
    "await": 300,
    "hitstop": 45,
    "shake": {
      "amp": 0.045,
      "ms": 160
    },
    "steps": [
      {
        "k": "circle",
        "at": "c",
        "glyph": "eye",
        "r": 0.62,
        "dur": 460,
        "c1": "#C79BFF",
        "c2": "#8A4FD8"
      },
      {
        "k": "ring",
        "at": "c",
        "c1": "#8A4FD8",
        "c2": "#C79BFF",
        "r0": 0.35,
        "r1": 1.1,
        "dur": 380,
        "delay": 10
      },
      {
        "k": "proj",
        "at": "t",
        "from": "c",
        "to": "t",
        "kind": "orb",
        "size": 0.62,
        "dur": 270,
        "arc": 0.45,
        "trail": true,
        "c1": "#8A4FD8",
        "c2": "#C79BFF"
      },
      {
        "k": "arc",
        "at": "t",
        "from": "c",
        "to": "t",
        "n": 2,
        "width": 0.16,
        "dur": 240,
        "c1": "#C79BFF",
        "c2": "#FFFFFF",
        "delay": 110
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#8A4FD8",
        "c2": "#C79BFF",
        "size": 2,
        "dur": 240,
        "delay": 205
      },
      {
        "k": "ring",
        "at": "t",
        "c1": "#8A4FD8",
        "c2": "#C79BFF",
        "r0": 0.35,
        "r1": 1.35,
        "dur": 420,
        "delay": 205
      },
      {
        "k": "burst",
        "at": "t",
        "n": 14,
        "speed": 2.4,
        "up": 0.9,
        "size": 0.22,
        "dur": 460,
        "mode": "implode",
        "delay": 205,
        "c1": "#C79BFF",
        "c2": "#5A2B9A"
      },
      {
        "k": "mist",
        "at": "t",
        "n": 5,
        "r": 0.6,
        "dur": 860,
        "c1": "#4A2B6A",
        "c2": "#FFFFFF",
        "delay": 220,
        "alpha": 0.34
      },
      {
        "k": "sparkle",
        "at": "t",
        "n": 6,
        "r": 0.5,
        "c1": "#C79BFF",
        "c2": "#8A4FD8",
        "dur": 480,
        "delay": 210
      }
    ],
    "hits": [
      {
        "k": "flash",
        "at": "t",
        "c1": "#8A4FD8",
        "c2": "#C79BFF",
        "size": 1.5,
        "dur": 200
      },
      {
        "k": "burst",
        "at": "t",
        "n": 8,
        "speed": 2.4,
        "up": 0.8,
        "size": 0.18,
        "dur": 300,
        "c1": "#C79BFF",
        "c2": "#5A2B9A"
      }
    ],
    "vfx": "어둠 마법진 + 흑보라 구체 궤적·전격 아크 + 안으로 빨려드는 어둠 입자·보랏빛 파열·연기",
    "sfx": {
      "cast": [
        [
          "tone",
          "sine",
          520,
          130,
          0.34,
          0.09,
          0,
          0.008
        ],
        [
          "noise",
          "bandpass",
          420,
          220,
          1.4,
          0.26,
          0.08,
          0.02
        ],
        [
          "arp",
          "sine",
          [
            440,
            415.3,
            311.1
          ],
          0.06,
          0.2,
          0.04,
          0.05
        ]
      ],
      "hit": [
        [
          "tone",
          "sine",
          180,
          70,
          0.16,
          0.1,
          0,
          0.008
        ],
        [
          "noise",
          "lowpass",
          500,
          0,
          0.9,
          0.12,
          0.09,
          0
        ]
      ]
    }
  },
  "dark_heal": {
    "name": "어둠의 치유",
    "lunge": false,
    "await": 280,
    "steps": [
      {
        "k": "circle",
        "at": "t",
        "glyph": "eye",
        "r": 0.88,
        "dur": 780,
        "c1": "#C79BFF",
        "c2": "#8A4FD8"
      },
      {
        "k": "pillar",
        "at": "t",
        "width": 0.78,
        "height": 2.5,
        "dur": 600,
        "c1": "#C79BFF",
        "c2": "#E8D8FF"
      },
      {
        "k": "pulse",
        "at": "t",
        "r": 1.1,
        "height": 2.4,
        "dur": 720,
        "c1": "#C79BFF",
        "c2": "#8A4FD8"
      },
      {
        "k": "ring",
        "at": "t",
        "c1": "#C79BFF",
        "c2": "#FFFFFF",
        "r0": 0.4,
        "r1": 1.25,
        "dur": 480
      },
      {
        "k": "aura",
        "at": "t",
        "n": 16,
        "r": 0.58,
        "height": 1.7,
        "dur": 720,
        "mode": "swirl",
        "c1": "#C79BFF",
        "c2": "#8A4FD8",
        "delay": 30
      },
      {
        "k": "rain",
        "at": "t",
        "n": 10,
        "r": 0.65,
        "dur": 600,
        "kind": "petal",
        "c1": "#C79BFF",
        "c2": "#E8D8FF",
        "delay": 50
      },
      {
        "k": "mist",
        "at": "t",
        "n": 4,
        "r": 0.6,
        "dur": 780,
        "c1": "#6A4A9A",
        "c2": "#FFFFFF",
        "delay": 60,
        "alpha": 0.26
      },
      {
        "k": "sparkle",
        "at": "t",
        "n": 8,
        "r": 0.5,
        "c1": "#E8D8FF",
        "c2": "#C79BFF",
        "dur": 720,
        "delay": 60
      }
    ],
    "hits": [],
    "vfx": "보랏빛 눈 룬 마법진 + 상승 어둠 치유 기둥·오라 펄스 + 소용돌이치는 자줏빛 연기·어두운 꽃잎",
    "sfx": {
      "cast": [
        [
          "tone",
          "sine",
          220,
          330,
          0.36,
          0.075,
          0,
          0.008
        ],
        [
          "arp",
          "sine",
          [
            440,
            523.3,
            659.3,
            880
          ],
          0.07,
          0.24,
          0.04,
          0.05
        ],
        [
          "noise",
          "bandpass",
          500,
          900,
          1.2,
          0.34,
          0.045,
          0.03
        ],
        [
          "bell",
          659.3,
          0.5,
          0.045,
          0.22
        ]
      ]
    }
  },
  "curse_weaken": {
    "name": "쇠약의 저주",
    "lunge": false,
    "await": 280,
    "steps": [
      {
        "k": "circle",
        "at": "t",
        "glyph": "eye",
        "r": 0.9,
        "dur": 760,
        "c1": "#C79BFF",
        "c2": "#8A4FD8"
      },
      {
        "k": "rune",
        "at": "t",
        "glyph": "tri",
        "r": 0.6,
        "dur": 640,
        "c1": "#8A4FD8",
        "c2": "#C79BFF",
        "spin": -1.2,
        "delay": 40
      },
      {
        "k": "ring",
        "at": "t",
        "c1": "#8A4FD8",
        "c2": "#C79BFF",
        "r0": 0.4,
        "r1": 1.3,
        "dur": 460,
        "delay": 20
      },
      {
        "k": "aura",
        "at": "t",
        "n": 16,
        "r": 0.55,
        "height": 1.6,
        "dur": 700,
        "mode": "fall",
        "c1": "#C79BFF",
        "c2": "#8A4FD8",
        "delay": 30
      },
      {
        "k": "burst",
        "at": "t",
        "n": 12,
        "speed": 2,
        "up": 0.8,
        "size": 0.22,
        "dur": 460,
        "mode": "implode",
        "delay": 40,
        "c1": "#C79BFF",
        "c2": "#5A2B9A"
      },
      {
        "k": "mist",
        "at": "t",
        "n": 4,
        "r": 0.55,
        "dur": 820,
        "c1": "#4A2B6A",
        "c2": "#FFFFFF",
        "delay": 60,
        "alpha": 0.3
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#8A4FD8",
        "c2": "#C79BFF",
        "size": 1.7,
        "dur": 240,
        "delay": 40
      },
      {
        "k": "sparkle",
        "at": "t",
        "n": 6,
        "r": 0.5,
        "c1": "#C79BFF",
        "c2": "#8A4FD8",
        "dur": 560,
        "delay": 50
      }
    ],
    "hits": [],
    "vfx": "대상 발밑 눈 룬·삼각 저주 마법진 + 아래로 가라앉는 어둠 입자 + 빨려드는 저주 구·연기",
    "sfx": {
      "cast": [
        [
          "arp",
          "sawtooth",
          [
            311.1,
            293.7,
            261.6
          ],
          0.08,
          0.26,
          0.05,
          0
        ],
        [
          "noise",
          "bandpass",
          360,
          180,
          1.3,
          0.34,
          0.08,
          0.02
        ],
        [
          "tone",
          "sine",
          150,
          90,
          0.36,
          0.06,
          0.04,
          0.008
        ]
      ]
    }
  },
  "halberd_cleave": {
    "name": "미늘창 일격",
    "lunge": true,
    "await": 300,
    "hitstop": 60,
    "shake": {
      "amp": 0.06,
      "ms": 200
    },
    "steps": [
      {
        "k": "circle",
        "at": "c",
        "glyph": "tri",
        "r": 0.64,
        "dur": 480,
        "c1": "#DCEBFF",
        "c2": "#FFE9B0"
      },
      {
        "k": "swordwave",
        "at": "t",
        "from": "c",
        "to": "t",
        "size": 1.5,
        "dur": 250,
        "c1": "#FFE9B0",
        "c2": "#FFFFFF"
      },
      {
        "k": "combo",
        "at": "t",
        "hits": 2,
        "c1": "#DCEBFF",
        "c2": "#FFFFFF",
        "scale": 1.65,
        "dur": 230,
        "delay": 90,
        "angle": 0.5
      },
      {
        "k": "slash",
        "at": "t",
        "c1": "#FFE9B0",
        "c2": "#FFFFFF",
        "angle": -0.4,
        "scale": 1.8,
        "dur": 220,
        "delay": 100
      },
      {
        "k": "slash",
        "at": "t",
        "c1": "#DCEBFF",
        "c2": "#FFFFFF",
        "angle": 0.7,
        "scale": 1.8,
        "dur": 220,
        "delay": 140
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#FFE9B0",
        "c2": "#FFFFFF",
        "size": 2,
        "dur": 220,
        "delay": 100
      },
      {
        "k": "ring",
        "at": "t",
        "c1": "#FFE9B0",
        "c2": "#DCEBFF",
        "r0": 0.4,
        "r1": 1.45,
        "dur": 440,
        "delay": 100
      },
      {
        "k": "burst",
        "at": "t",
        "n": 14,
        "speed": 2.8,
        "up": 1,
        "size": 0.22,
        "dur": 420,
        "delay": 100,
        "c1": "#FFE9B0",
        "c2": "#FFFFFF"
      },
      {
        "k": "sparkle",
        "at": "t",
        "n": 6,
        "r": 0.5,
        "c1": "#FFF3C4",
        "c2": "#FFFFFF",
        "dur": 460,
        "delay": 110
      }
    ],
    "hits": [
      {
        "k": "slash",
        "at": "t",
        "c1": "#FFFFFF",
        "c2": "#FFFFFF",
        "angle": 0.4,
        "scale": 1.05,
        "dur": 140
      },
      {
        "k": "burst",
        "at": "t",
        "n": 8,
        "speed": 2.4,
        "up": 0.8,
        "size": 0.18,
        "dur": 300,
        "c1": "#FFE9B0",
        "c2": "#FFFFFF"
      }
    ],
    "vfx": "강철빛 미늘창 검기 + 크게 교차하는 2연 참격·연타 스파크 + 넓은 충격 고리·섬광",
    "sfx": {
      "cast": [
        [
          "noise",
          "bandpass",
          1700,
          900,
          0.9,
          0.2,
          0.11,
          0
        ],
        [
          "noise",
          "bandpass",
          1500,
          2600,
          1,
          0.16,
          0.07,
          0.08
        ],
        [
          "tone",
          "triangle",
          420,
          210,
          0.16,
          0.05,
          0,
          0.008
        ]
      ],
      "hit": [
        [
          "noise",
          "bandpass",
          1900,
          0,
          1.2,
          0.07,
          0.1,
          0
        ],
        [
          "tone",
          "triangle",
          360,
          240,
          0.08,
          0.06,
          0,
          0.008
        ]
      ]
    }
  },
  "sky_dive": {
    "name": "창공 급강하",
    "lunge": true,
    "await": 300,
    "hitstop": 65,
    "shake": {
      "amp": 0.08,
      "ms": 240
    },
    "steps": [
      {
        "k": "circle",
        "at": "c",
        "glyph": "tri",
        "r": 0.64,
        "dur": 480,
        "c1": "#7BD86A",
        "c2": "#FFFFFF"
      },
      {
        "k": "ring",
        "at": "c",
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "r0": 0.35,
        "r1": 1.1,
        "dur": 360,
        "delay": 10
      },
      {
        "k": "proj",
        "at": "t",
        "from": "c",
        "to": "t",
        "kind": "spear",
        "size": 0.62,
        "dur": 240,
        "arc": 1.25,
        "trail": true,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF"
      },
      {
        "k": "swordwave",
        "at": "t",
        "from": "c",
        "to": "t",
        "size": 1.4,
        "dur": 250,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "delay": 40
      },
      {
        "k": "wave",
        "at": "t",
        "kind": "rings",
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "r1": 1.55,
        "dur": 480,
        "delay": 110
      },
      {
        "k": "combo",
        "at": "t",
        "hits": 2,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "scale": 1.5,
        "dur": 220,
        "delay": 130,
        "angle": 0.6
      },
      {
        "k": "slash",
        "at": "t",
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "angle": 0.6,
        "scale": 1.7,
        "dur": 210,
        "delay": 130
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "size": 2.1,
        "dur": 230,
        "delay": 130
      },
      {
        "k": "burst",
        "at": "t",
        "n": 16,
        "speed": 2.8,
        "up": 1.3,
        "size": 0.22,
        "dur": 440,
        "delay": 130,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF"
      },
      {
        "k": "leaves",
        "at": "t",
        "n": 10,
        "r": 0.65,
        "height": 1.7,
        "dur": 760,
        "c1": "#7BD86A",
        "c2": "#B7F0C8",
        "delay": 140
      },
      {
        "k": "pulse",
        "at": "t",
        "r": 1.1,
        "height": 1.9,
        "dur": 480,
        "c1": "#B7F0C8",
        "c2": "#7BD86A",
        "delay": 120
      }
    ],
    "hits": [
      {
        "k": "slash",
        "at": "t",
        "c1": "#B7F0C8",
        "c2": "#FFFFFF",
        "angle": 0.5,
        "scale": 1,
        "dur": 140
      },
      {
        "k": "burst",
        "at": "t",
        "n": 8,
        "speed": 2.4,
        "up": 0.8,
        "size": 0.18,
        "dur": 300,
        "c1": "#B7F0C8",
        "c2": "#FFFFFF"
      },
      {
        "k": "leaves",
        "at": "t",
        "n": 4,
        "r": 0.45,
        "height": 1.1,
        "dur": 520,
        "c1": "#7BD86A",
        "c2": "#B7F0C8"
      }
    ],
    "vfx": "하늘에서 곧장 내리꽂히는 급강하 창 궤적 + 착지 충격 고리·검기 참격·깃잎 바람·상승 여파",
    "sfx": {
      "cast": [
        [
          "tone",
          "sine",
          1100,
          320,
          0.22,
          0.07,
          0,
          0.008
        ],
        [
          "noise",
          "bandpass",
          3200,
          900,
          1,
          0.2,
          0.1,
          0.02
        ],
        [
          "pluck",
          240,
          0.08,
          0.06,
          0
        ]
      ],
      "hit": [
        [
          "thump",
          120,
          55,
          0.14,
          0.11,
          0
        ],
        [
          "noise",
          "bandpass",
          1800,
          700,
          1.1,
          0.09,
          0.1,
          0
        ]
      ]
    }
  },
  "ember_slash": {
    "name": "잿불 베기",
    "lunge": true,
    "await": 310,
    "hitstop": 55,
    "shake": {
      "amp": 0.05,
      "ms": 180
    },
    "steps": [
      {
        "k": "circle",
        "at": "c",
        "glyph": "tri",
        "r": 0.62,
        "dur": 480,
        "c1": "#FF7A2C",
        "c2": "#FFD45C"
      },
      {
        "k": "swordwave",
        "at": "t",
        "from": "c",
        "to": "t",
        "size": 1.35,
        "dur": 250,
        "c1": "#FF9A4A",
        "c2": "#FFE27A"
      },
      {
        "k": "combo",
        "at": "t",
        "hits": 2,
        "c1": "#FF9A4A",
        "c2": "#FFE27A",
        "scale": 1.55,
        "dur": 230,
        "delay": 90,
        "angle": 0.4
      },
      {
        "k": "slash",
        "at": "t",
        "c1": "#FF7A2C",
        "c2": "#FFF3C4",
        "angle": 0.4,
        "scale": 1.75,
        "dur": 220,
        "delay": 100
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#FF9A4A",
        "c2": "#FFF3C4",
        "size": 1.9,
        "dur": 220,
        "delay": 100
      },
      {
        "k": "fireball",
        "at": "t",
        "size": 1.25,
        "dur": 500,
        "c1": "#FF6B2C",
        "c2": "#FFD45C",
        "c3": "#FFF3C4",
        "delay": 100
      },
      {
        "k": "embers",
        "at": "t",
        "n": 16,
        "r": 0.55,
        "height": 2,
        "dur": 950,
        "c1": "#FF7A2C",
        "c2": "#FFD45C",
        "delay": 100
      },
      {
        "k": "scorch",
        "at": "t",
        "dur": 680,
        "delay": 110
      },
      {
        "k": "ring",
        "at": "t",
        "c1": "#FF7A2C",
        "c2": "#FFD45C",
        "r0": 0.4,
        "r1": 1.3,
        "dur": 420,
        "delay": 100
      },
      {
        "k": "burst",
        "at": "t",
        "n": 12,
        "speed": 2.4,
        "up": 1.1,
        "size": 0.2,
        "dur": 400,
        "delay": 100,
        "c1": "#FF9A4A",
        "c2": "#FFE27A"
      }
    ],
    "hits": [
      {
        "k": "slash",
        "at": "t",
        "c1": "#FFF3C4",
        "c2": "#FFFFFF",
        "angle": 0.3,
        "scale": 1,
        "dur": 140
      },
      {
        "k": "burst",
        "at": "t",
        "n": 8,
        "speed": 2.4,
        "up": 0.9,
        "size": 0.18,
        "dur": 300,
        "c1": "#FFD45C",
        "c2": "#FFF3C4"
      },
      {
        "k": "embers",
        "at": "t",
        "n": 4,
        "r": 0.4,
        "height": 1,
        "dur": 520,
        "c1": "#FF7A2C",
        "c2": "#FFD45C"
      }
    ],
    "vfx": "잿빛-주황 잔불 검기 + 2연 참격·불꽃 폭발 + 위로 피어오르는 불티 분수·그을림",
    "sfx": {
      "cast": [
        [
          "noise",
          "bandpass",
          2400,
          800,
          0.9,
          0.2,
          0.11,
          0
        ],
        [
          "noise",
          "lowpass",
          900,
          300,
          1,
          0.2,
          0.07,
          0.03
        ],
        [
          "tone",
          "sawtooth",
          300,
          140,
          0.14,
          0.05,
          0,
          0.008
        ],
        [
          "shimmer",
          [
            1760,
            1318.5,
            1975.5
          ],
          0.2,
          0.03,
          0.08,
          0.05
        ]
      ],
      "hit": [
        [
          "noise",
          "lowpass",
          700,
          200,
          1,
          0.14,
          0.11,
          0
        ],
        [
          "noise",
          "highpass",
          4000,
          0,
          1,
          0.06,
          0.07,
          0
        ]
      ]
    }
  },
  "flame_wave": {
    "name": "불길 휘몰이",
    "lunge": false,
    "await": 360,
    "hitstop": 65,
    "shake": {
      "amp": 0.085,
      "ms": 300
    },
    "steps": [
      {
        "k": "circle",
        "at": "t",
        "glyph": "hex",
        "r": 1,
        "dur": 800,
        "c1": "#FF7A2C",
        "c2": "#FFD45C"
      },
      {
        "k": "wave",
        "at": "c",
        "kind": "rings",
        "c1": "#FF6B2C",
        "c2": "#FFD45C",
        "r1": 2,
        "dur": 560
      },
      {
        "k": "wave",
        "at": "c",
        "kind": "chevron",
        "dir": "c2last",
        "r1": 1.7,
        "dur": 360,
        "c1": "#FF9A4A",
        "c2": "#FFD45C",
        "delay": 30
      },
      {
        "k": "fireball",
        "at": "all",
        "size": 1.5,
        "dur": 580,
        "c1": "#FF6B2C",
        "c2": "#FFD45C",
        "c3": "#FFF3C4",
        "delay": 50
      },
      {
        "k": "pillar",
        "at": "all",
        "width": 0.85,
        "height": 3,
        "dur": 580,
        "c1": "#FF6B2C",
        "c2": "#FFF3C4",
        "delay": 60
      },
      {
        "k": "embers",
        "at": "all",
        "n": 18,
        "r": 0.75,
        "height": 2.2,
        "dur": 1000,
        "c1": "#FF7A2C",
        "c2": "#FFD45C",
        "delay": 60
      },
      {
        "k": "burst",
        "at": "all",
        "n": 14,
        "speed": 2.8,
        "up": 1.1,
        "size": 0.24,
        "dur": 460,
        "delay": 70,
        "c1": "#FF7A2C",
        "c2": "#FFD45C"
      },
      {
        "k": "flash",
        "at": "t",
        "c1": "#FF7A2C",
        "c2": "#FFE27A",
        "size": 2.4,
        "dur": 280,
        "delay": 40
      },
      {
        "k": "scorch",
        "at": "all",
        "dur": 840,
        "delay": 80
      },
      {
        "k": "mist",
        "at": "all",
        "n": 4,
        "r": 0.65,
        "dur": 880,
        "c1": "#6A5148",
        "c2": "#FFFFFF",
        "delay": 150,
        "alpha": 0.26
      }
    ],
    "hits": [
      {
        "k": "burst",
        "at": "all",
        "n": 10,
        "speed": 2.6,
        "up": 1.2,
        "size": 0.22,
        "dur": 320,
        "c1": "#FFD45C",
        "c2": "#FFF3C4"
      },
      {
        "k": "flash",
        "at": "all",
        "c1": "#FF7A2C",
        "c2": "#FFE27A",
        "size": 1.6,
        "dur": 200
      },
      {
        "k": "embers",
        "at": "all",
        "n": 5,
        "r": 0.4,
        "height": 1.1,
        "dur": 520,
        "c1": "#FF7A2C",
        "c2": "#FFD45C"
      }
    ],
    "vfx": "화염 마법진 + 시전자에서 번지는 이중 화염 파문·셰브런 + 들불 폭발·화염기둥·불티·그을림",
    "sfx": {
      "cast": [
        [
          "noise",
          "lowpass",
          300,
          1800,
          0.8,
          0.5,
          0.15,
          0
        ],
        [
          "noise",
          "lowpass",
          1800,
          400,
          0.9,
          0.35,
          0.1,
          0.15
        ],
        [
          "tone",
          "sawtooth",
          110,
          220,
          0.4,
          0.06,
          0,
          0.008
        ],
        [
          "shimmer",
          [
            1174.7,
            880,
            1318.5
          ],
          0.25,
          0.04,
          0.12,
          0.05
        ]
      ],
      "hit": [
        [
          "noise",
          "lowpass",
          800,
          200,
          1,
          0.18,
          0.12,
          0
        ],
        [
          "thump",
          120,
          50,
          0.15,
          0.09,
          0
        ]
      ]
    }
  },
  "ember_roar": {
    "name": "잿빛 포효",
    "lunge": false,
    "await": 260,
    "shake": {
      "amp": 0.09,
      "ms": 340
    },
    "steps": [
      {
        "k": "circle",
        "at": "c",
        "glyph": "tri",
        "r": 0.95,
        "dur": 760,
        "c1": "#FF7A2C",
        "c2": "#FFD45C"
      },
      {
        "k": "wave",
        "at": "c",
        "kind": "rings",
        "c1": "#FF6B2C",
        "c2": "#FFD45C",
        "r1": 2,
        "dur": 560
      },
      {
        "k": "wave",
        "at": "c",
        "kind": "pulse",
        "c1": "#FF9A4A",
        "c2": "#FFFFFF",
        "r1": 1.25,
        "dur": 460,
        "delay": 60
      },
      {
        "k": "pulse",
        "at": "c",
        "r": 1.3,
        "height": 2.6,
        "dur": 660,
        "c1": "#FF7A2C",
        "c2": "#FFD45C"
      },
      {
        "k": "pillar",
        "at": "c",
        "width": 0.85,
        "height": 2.8,
        "dur": 560,
        "c1": "#FF7A2C",
        "c2": "#FFF3C4",
        "delay": 30
      },
      {
        "k": "embers",
        "at": "c",
        "n": 22,
        "r": 0.75,
        "height": 2.3,
        "dur": 1100,
        "c1": "#FF7A2C",
        "c2": "#FFD45C",
        "delay": 30
      },
      {
        "k": "burst",
        "at": "c",
        "n": 18,
        "speed": 2.2,
        "up": 1.9,
        "size": 0.26,
        "dur": 620,
        "mode": "fountain",
        "delay": 30,
        "c1": "#FF7A2C",
        "c2": "#FFD45C"
      },
      {
        "k": "flash",
        "at": "c",
        "c1": "#FF7A2C",
        "c2": "#FFE27A",
        "size": 2.1,
        "dur": 300,
        "delay": 20
      },
      {
        "k": "aura",
        "at": "c",
        "n": 16,
        "r": 0.7,
        "height": 1.8,
        "dur": 720,
        "mode": "rise",
        "c1": "#FF7A2C",
        "c2": "#FFB15C",
        "delay": 30
      }
    ],
    "hits": [],
    "vfx": "시전자 중심 3중 적황색 포효 충격 고리 + 상승 화염 기둥·오라 펄스 + 치솟는 잿불·불티",
    "sfx": {
      "cast": [
        [
          "tone",
          "sawtooth",
          140,
          70,
          0.4,
          0.1,
          0,
          0.008
        ],
        [
          "noise",
          "lowpass",
          700,
          350,
          1.1,
          0.45,
          0.12,
          0.02
        ],
        [
          "noise",
          "bandpass",
          1200,
          600,
          1,
          0.3,
          0.07,
          0.12
        ],
        [
          "thump",
          90,
          45,
          0.24,
          0.1,
          0.05
        ],
        [
          "bell",
          440,
          0.5,
          0.04,
          0.2
        ]
      ]
    }
  }
};

export default SKILL_FX;
