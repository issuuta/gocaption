# 직접 만들기

리눅스와 Node.js 22에서 윈도우용 묶음을 만듭니다.

1. `app`과 `tool` 폴더에서 각각 `npm ci`를 합니다.
2. Silero VAD 파일(`vad.gguf`)을 `m/silero.gguf`에 둡니다. 말이 시작되고 끝나는 곳을 찾는 작은 모델입니다.
3. Microsoft Visual C++ 런타임의 `msvcp140.dll`, `msvcp140_1.dll`, `msvcp140_atomic_wait.dll`, `vcruntime140.dll`, `vcruntime140_1.dll`을 `tool/win/crt`에 둡니다. 재배포 조건 때문에 저장소에는 넣지 않았습니다.
4. `bash tool/pack.sh out`을 실행하면 `out/GoCaption-WIN-v버전` 폴더가 생깁니다.

음성, 번역, 판서 모델은 앱이 켜진 뒤 고를 때 받습니다. 주소와 해시는 `app/ui/langs.js`에 있습니다.
