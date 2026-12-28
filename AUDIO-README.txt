《벨라노어 연대기 (VELLANOR)》 v2.2 — 오디오 팩 (BGM 5곡)
=====================================================================

이 ZIP에는 v2.2 오케스트라 BGM 5곡의 적용본(64kbps 스테레오 48kHz MP3, libmp3lame)이
아래 두 경로에 들어 있습니다. core ZIP을 푼 폴더(vellanor-v2/) 위에 그대로 풀어 주세요.

  vellanor-v2/src/assets/audio/title.mp3     (타이틀 화면)
  vellanor-v2/src/assets/audio/journey.mp3   (마을 · 대화 · 월드맵 · 편성)
  vellanor-v2/src/assets/audio/battle.mp3    (일반 전투)
  vellanor-v2/src/assets/audio/boss.mp3      (보스 전투 · 1-3)
  vellanor-v2/src/assets/audio/ending.mp3    (엔딩 · 에필로그 · 승리 결과)
  vellanor-v2/dist/assets/audio/*.mp3        (위 5곡의 dist 사본 — 같은 파일)

풀고 나면 완전한 v2.2 소스 트리가 됩니다.
  - `python3 tools/build.py` 로 dist/와 vellanor-playtest-standalone.html(오디오 base64 인라인)을 재생성할 수 있습니다.
  - 단독 실행용 vellanor-playtest-standalone.html에는 이 5곡이 base64 data URI로 이미 인라인되어 있어 별도 파일이 필요 없습니다.

원본(48kHz 스테레오 192kbps) → 적용 인코딩 명령:
  ffmpeg -i in.mp3 -vn -map_metadata -1 -codec:a libmp3lame -b:a 64k -ac 2 -ar 48000 -joint_stereo 1 out.mp3

용량: 5곡 합계 3,680,640 bytes (3.51 MiB) — title 722,112 · journey 721,728 · battle 722,112 · boss 722,112 · ending 792,576
