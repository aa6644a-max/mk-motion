# Prompt Motion 레퍼런스

[Prompt Motion 갤러리](https://prompt-motion.com/)에서 2026-12-15에 확인한 공개 항목 248개다. 프롬프트만 있는 항목 242개, 스킬만 있는 항목 5개, 둘 다 있는 항목 1개를 갤러리 순서로 실었다. 제목 링크를 열면 원본 영상과 사이트가 제공하는 프롬프트 또는 스킬 안내를 볼 수 있다.

## 영상에 적용하기

1. 아래 표에서 제목이나 작성자로 찾고 원본 페이지에서 원하는 움직임을 확인한다. 등장·정지·퇴장 구간, 이징, 카메라 이동, 레이어 순서를 작업할 영상에 맞춰 정리한다.
2. 아래 표의 예처럼 기존 효과를 조합한다. 프레임 번호로 같은 장면을 재현할 수 있게 짜고, 길이와 타이밍은 [timing.md](timing.md)를 따른다. 사진과 글자는 박자마다 들썩이지 않게 하고, 등장과 전환 시점에 박자를 활용한다.
3. 스킬 배지가 있는 항목은 아래 설치 방법으로 원본 스킬을 받아 사용한다. 프롬프트 본문과 원본 영상은 제목 링크에서 확인한다.
4. 기존 Canvas 효과로 표현하기 어려운 장면은 별도 구현이 필요하다. 작업한 장면을 미리 재생하고 [motion-review-gates](../../motion-review-gates/SKILL.md)로 검토한다.

| 참고할 연출 | Canvas에서 시작할 곳 |
|---|---|
| [Bold kinetic type showreel](https://prompt-motion.com/shneural-2abdfa) | [글자 효과](text.md)의 마스크 등장과 글자 간 시차 |
| [Photo print app launch film](https://prompt-motion.com/twoclipping-221cab) | [사진 효과](photo.md)의 사진 카드와 레이어 배치 |
| [Shape morphing through UI states](https://prompt-motion.com/twoclipping-5cba86) | [전환 효과](transition.md)의 마스크 전환과 이어지는 요소 배치 |
| [Kinetic type and particle showreel](https://prompt-motion.com/m1n9-k7-ff9ab9) | [글자 효과](text.md)와 [소품·배경 효과](props.md)의 파티클 조합 |
| [HTML app demo skill](https://prompt-motion.com/mengto-a7f4679) | [앱 소개 원테이크 예제](../../canvas-film-engine/examples/app-promo/)의 UI 모듈과 카메라 구성 |

## 외부 스킬 실행 환경

저장소 루트에서 `node skills/motion-effects/scripts/install-prompt-motion.mjs`를 실행하면, 아래 6개 스킬을 검토한 커밋과 라이선스 그대로 `out/prompt-motion/upstream/`에 받는다. 해당 폴더의 `SKILL.md`를 작업에 맞춰 열어 사용한다. 설치 스크립트는 소스만 받으며 원본 스크립트나 의존성 설치를 자동 실행하지 않는다.

| 스킬 | 설치 후 열 파일 (upstream 기준) | 작업 환경 |
|---|---|---|
| TasteSkill | `taste-skill/skills/taste-skill/SKILL.md` | Node 기반 웹 UI 디자인 도구. 작업 폴더에서 실행하면 작업 파일을 만든다. |
| HTML app demo | `Skills/agent-skills/web-design/html-demo/SKILL.md` | 브라우저에서 React 또는 바닐라 HTML 데모. 캡처는 Playwright가 필요하다. |
| Cinetic | `cinetic/skills/cinetic/SKILL.md` | Node, React, Remotion 영상 프로젝트 |
| Product Film | `product-film-skill/plugins/product-film/skills/product-film/SKILL.md` | React, Remotion 및 영상 검수용 Python·ffmpeg |
| Session Story | `hyperframes-community-skills/skills/session-story/SKILL.md` | HyperFrames, p5, ffmpeg. Windows에서 원본 음악까지 만들려면 FluidSynth와 General MIDI SoundFont가 필요하다. |
| Generative Film | `buildfast-skills/generative-film-skill/SKILL.md` | Python, pycairo, Pillow, NumPy, ffmpeg |

Windows에서 확인한 범위는 TasteSkill 팔레트 생성, HTML app demo 4프레임 캡처, Cinetic 60프레임 MP4, Product Film 검수 도구의 테스트 루프 검사, Session Story 타임라인 생성과 2프레임 캡처, Generative Film 예제 오디오와 3프레임 렌더다. Generative Film 예제의 Pillow는 RAQM 없이 기본 글자 배치로 동작했다. Cinetic과 Session Story의 원본 잠금 파일에서 npm 감사 경고가 나왔으며 의존성 버전은 검증한 원본 그대로 사용했다.

## Canvas에서 렌더한 예제

[Canvas 예제](../../canvas-film-engine/examples/prompt-motion/index.html)는 제목 마스크 등장, 배경 파티클, 버튼이 화면으로 커지는 전환, 이미지 카드 순차 등장을 8초짜리 영상에 조합한다. 사진 자리는 기존 갤러리가 그리는 합성 풍경으로 채웠다. 글자와 카드는 등장 후 제자리에 둔다.

```sh
node skills/canvas-film-engine/scripts/render.mjs skills/canvas-film-engine/examples/prompt-motion/index.html out/prompt-motion/canvas-frames 30 2
ffmpeg -framerate 30 -i out/prompt-motion/canvas-frames/f%05d.jpg -c:v libx264 -pix_fmt yuv420p out/prompt-motion/canvas.mp4
```

## 전체 목록

| 원본 제목 | 작성자 | 제공 유형 | 원본 스킬 |
|---|---|---|---|
| [Claude motion designer showreel](https://prompt-motion.com/stephanlivera-df17a2) | @stephanlivera | 프롬프트 | — |
| [Shape morphing through UI states](https://prompt-motion.com/twoclipping-5cba86) | @twoclipping | 프롬프트 | — |
| [Bold kinetic type showreel](https://prompt-motion.com/shneural-2abdfa) | @shneural | 프롬프트 | — |
| [Abstract motion design reel](https://prompt-motion.com/ajith-io-b5626e) | @ajith_io | 프롬프트 | — |
| [Photo print app launch film](https://prompt-motion.com/twoclipping-221cab) | @twoclipping | 프롬프트 | — |
| [Landing page 3D scroll](https://prompt-motion.com/twoclipping-d89be5) | @twoclipping | 프롬프트 | — |
| [Motion designer showreel](https://prompt-motion.com/himanshutwtxs-5f4b43) | @himanshutwtxs | 프롬프트 | — |
| [Enxovaly baby app promo](https://prompt-motion.com/gabrielbuzziv-4ff0c6) | @gabrielbuzziv | 프롬프트 | — |
| [Engraving-style Claude ad](https://prompt-motion.com/lexnlin-038035) | @LexnLin | 프롬프트 | — |
| [Negroni recipe animation](https://prompt-motion.com/ror-fly-9950f1) | @Ror_Fly | 프롬프트 | — |
| [Marble statue music edit](https://prompt-motion.com/adonis-singh-f2a4fa) | @adonis_singh | 프롬프트 | — |
| [Launch video remake comparison](https://prompt-motion.com/notdwd-c2037d) | @notdwd | 프롬프트 | — |
| [Travel visa service promo](https://prompt-motion.com/thismacapital-dfba20) | @thismacapital | 프롬프트 | — |
| [TasteSkill dashboard showcase](https://prompt-motion.com/lexnlin-f9b3bd8) | @LexnLin | 스킬 | [저장소](https://github.com/Leonxlnx/taste-skill) |
| [HTML app demo skill](https://prompt-motion.com/mengto-a7f4679) | @MengTo | 스킬 | [저장소](https://github.com/MengTo/Skills/tree/main/agent-skills/web-design/html-demo) |
| [Distilbook product video](https://prompt-motion.com/ajith-io-c52e09) | @ajith_io | 프롬프트 | — |
| [UGC ad generator promo](https://prompt-motion.com/twoclipping-6dd14e) | @twoclipping | 프롬프트 | — |
| [ViralGrow product promo](https://prompt-motion.com/samuel-yostt-891f87) | @samuel_yostt | 프롬프트 | — |
| [Recursion explained in genres](https://prompt-motion.com/emollick-8661a8) | @emollick | 프롬프트 | — |
| [Butterfly flight in one shot](https://prompt-motion.com/gabrielchua-484521) | @gabrielchua | 프롬프트 | — |
| [Cinetic skill launch film](https://prompt-motion.com/lexnlin-6161a6) | @LexnLin | 스킬 | [저장소](https://github.com/Leonxlnx/cinetic) |
| [Dub promo video](https://prompt-motion.com/steventey-0d20e4) | @steventey | 프롬프트 | — |
| [Animated business explainer](https://prompt-motion.com/alex-prompter-1ea044) | @alex_prompter | 프롬프트 | — |
| [Shin Majin-shiki promo](https://prompt-motion.com/majin-appsheet-2d3c1a) | @Majin_AppSheet | 프롬프트 | — |
| [TypingMind logo reveal](https://prompt-motion.com/tdinh-me-815acb) | @tdinh_me | 프롬프트 | — |
| [AjustaCV Pro pricing promo](https://prompt-motion.com/thayto-dev-44b911) | @thayto_dev | 프롬프트 | — |
| [Talking-head clip edit](https://prompt-motion.com/sab8a-364a5a) | @sab8a | 프롬프트 | — |
| [Reddit marketing tool launch video](https://prompt-motion.com/anthonyriera-9b1b2a) | @anthonyriera | 스킬 | [저장소](https://github.com/Rieranthony/product-film-skill) |
| [Lightspark social promo video](https://prompt-motion.com/davidmarcus-a28a60) | @davidmarcus | 프롬프트 | — |
| [TechHalla kinetic type bumper](https://prompt-motion.com/techhalla-90b8ec) | @techhalla | 프롬프트 | — |
| [Orange dot motion system](https://prompt-motion.com/ultimaxbt-bbebf5) | @ultimaxbt | 프롬프트 | — |
| [White ball UI motion loop](https://prompt-motion.com/rossaxbt-94583b) | @rossaxbt | 프롬프트 | — |
| [Four seasons train window](https://prompt-motion.com/itsolelehmann-e47532) | @itsolelehmann | 프롬프트 | — |
| [Derivative concept explainer](https://prompt-motion.com/linearuncle-5d2bae) | @LinearUncle | 프롬프트 | — |
| [Voice agent landing page](https://prompt-motion.com/pankajstwt-49978ed) | @pankajstwt | 프롬프트 | — |
| [Branding agency showreel](https://prompt-motion.com/jacksonfall-54b2ac) | @jacksonfall | 프롬프트 | — |
| [History of AI timeline](https://prompt-motion.com/kloss-xyz-fe0c31) | @kloss_xyz | 프롬프트 | — |
| [Claude motion reel](https://prompt-motion.com/jasonzhou1993-8595e0) | @jasonzhou1993 | 프롬프트 | — |
| [SuperX feature release teaser](https://prompt-motion.com/robj3d3-b18fad) | @robj3d3 | 프롬프트 | — |
| [mdfor.dev product intro video](https://prompt-motion.com/ho-ba-f3f0e9) | @HO_BA | 프롬프트 | — |
| [Distilbook motion showreel](https://prompt-motion.com/itisrazak-3ad902) | @itisRazak | 프롬프트 | — |
| [Frame by Frame launch video](https://prompt-motion.com/notdwd-7de38a) | @notdwd | 프롬프트 | — |
| [MotionSites one million visitors](https://prompt-motion.com/viktoroddy-98c1d8) | @viktoroddy | 프롬프트 | — |
| [Drone Emprit showreel](https://prompt-motion.com/ismailfahmi-557268) | @ismailfahmi | 프롬프트 | — |
| [Email tool promo reel](https://prompt-motion.com/melvynx-6cde6c) | @melvynx | 프롬프트 | — |
| [Ora 2 image model launch film](https://prompt-motion.com/rossaxbt-3085b7) | @rossaxbt | 프롬프트 | — |
| [Claude motion design reel](https://prompt-motion.com/tequilafunks-97f6c9) | @tequilafunks | 프롬프트 | — |
| [Claude motion design showreel](https://prompt-motion.com/sudo-kiran-49176d) | @sudo_kiran | 프롬프트 | — |
| [Motion techniques showreel](https://prompt-motion.com/lukasersil-0ed38e) | @lukasersil | 프롬프트 | — |
| [Porco Rosso sunset dogfight](https://prompt-motion.com/nft-chen-5f8bb0) | @NFT_Chen | 프롬프트 | — |
| [Pelican riding a bicycle](https://prompt-motion.com/axtonliu-0b861d) | @AxtonLiu | 프롬프트 | — |
| [Overthinking motion study](https://prompt-motion.com/gizakdag-cf4ae6) | @gizakdag | 프롬프트 | — |
| [Starry Night cat-spotting game](https://prompt-motion.com/mandelduck-95fd08) | @MandelDuck | 프롬프트 | — |
| [Beat-synced bouncing 3D ball](https://prompt-motion.com/gorden-sun-041f56) | @Gorden_Sun | 프롬프트 | — |
| [Distilbook promo showreel](https://prompt-motion.com/ajith-io-4c248f) | @ajith_io | 프롬프트 | — |
| [Jev engineering showreel](https://prompt-motion.com/polydao-7a572b) | @polydao | 프롬프트 | — |
| [Distilbook motion showreel](https://prompt-motion.com/ajith-io-ea7f2d) | @ajith_io | 프롬프트 | — |
| [Claude motion design showreel](https://prompt-motion.com/ayushunleashed-ece3e3) | @ayushunleashed | 프롬프트 | — |
| [Motion principles showreel](https://prompt-motion.com/chatgptastra-0d95c7) | @ChatGptAstra | 프롬프트 | — |
| [Food craving launch film](https://prompt-motion.com/ultimaxbt-2ddf1e) | @ultimaxbt | 프롬프트 | — |
| [Psychedelic hypnotic eye showreel](https://prompt-motion.com/monokern-ade5b6) | @monokern | 프롬프트 | — |
| [Chaotic Claude POV video](https://prompt-motion.com/kloss-xyz-15182a) | @kloss_xyz | 프롬프트 | — |
| [Celld job ownership explainer](https://prompt-motion.com/0xnfrith-5be616) | @0xnfrith | 프롬프트 | — |
| [Mathematics motion showreel](https://prompt-motion.com/math-files-39c9d0) | @Math_files | 프롬프트 | — |
| [Motion designer showreel](https://prompt-motion.com/hanifproduktif-54bdee) | @hanifproduktif | 프롬프트 | — |
| [DeFi Saver stop-motion explainer](https://prompt-motion.com/nikolajankovic-ce4ff4) | @_nikolajankovic | 프롬프트 | — |
| [Lism CSS 1.0 release video](https://prompt-motion.com/ddryo-loos-300829) | @ddryo_loos | 프롬프트 | — |
| [Motion designer showreel](https://prompt-motion.com/eyishazyer-af035b) | @eyishazyer | 프롬프트 | — |
| [Particle sphere motion reel](https://prompt-motion.com/blue-clarity-ef56d0) | @blue_clarity | 프롬프트 | — |
| [Easing and morphing showreel](https://prompt-motion.com/roundtablespace-d3a1be) | @RoundtableSpace | 프롬프트 | — |
| [Claude self-intro motion graphic](https://prompt-motion.com/1littlecoder-9fef89) | @1littlecoder | 프롬프트 | — |
| [NotchBrowser product teaser](https://prompt-motion.com/jake11moran-f60e35) | @jake11moran | 프롬프트 | — |
| [AI data centre 3D tour](https://prompt-motion.com/sayan-shanky-f850d8) | @Sayan_shanky | 프롬프트 | — |
| [What is Git explainer](https://prompt-motion.com/yunn260414-60d996) | @Yunn260414 | 프롬프트 | — |
| [Spotify product film](https://prompt-motion.com/brainextends-e19ac3) | @brainextends | 프롬프트 | — |
| [Higgsfield launch film](https://prompt-motion.com/baran-robin-12a52b) | @baran__robin | 프롬프트 | — |
| [Hoplite cloud handoff launch](https://prompt-motion.com/ryan-morr-ccc796) | @ryan_morr | 프롬프트 | — |
| [Poster breaking its frame](https://prompt-motion.com/pankajkumar-dev-0bee87) | @pankajkumar_dev | 프롬프트 | — |
| [DistilBook motion explainer](https://prompt-motion.com/sudo-kiran-b055de) | @sudo_kiran | 프롬프트 | — |
| [Motion designer résumé reel](https://prompt-motion.com/raphaelaubryy-4b137e) | @RaphaelAubryy | 프롬프트 | — |
| [Animated agent session story](https://prompt-motion.com/jake11moran-a269c4) | @jake11moran | 스킬 | [저장소](https://github.com/heygen-com/hyperframes-community-skills/tree/master/skills/session-story) |
| [Pixelup Labs studio showreel](https://prompt-motion.com/arjunsh1607-93005d) | @arjunsh1607 | 프롬프트 | — |
| [Claude motion reel](https://prompt-motion.com/codestackr-c071bf) | @codeSTACKr | 프롬프트 | — |
| [Browser automation skill launch](https://prompt-motion.com/hqmank-7c61f1) | @hqmank | 프롬프트 | — |
| [founder.page launch video](https://prompt-motion.com/ratheejaisal-1f4538) | @RatheeJaisal | 프롬프트 | — |
| [What day is it](https://prompt-motion.com/tankazunori0914-0fc886) | @tankazunori0914 | 프롬프트 | — |
| [TanStack AI launch film](https://prompt-motion.com/howdevelop-f97920) | @HowDevelop | 프롬프트 | — |
| [Alan agent platform promo](https://prompt-motion.com/prasad-pilla-2c0cba) | @prasad_pilla | 프롬프트 | — |
| [Sahi trading terminal reveal](https://prompt-motion.com/dale-vaz-cc612a) | @dale_vaz | 프롬프트 | — |
| [White Russian recipe animation](https://prompt-motion.com/sarut0bisasuke-cefa43) | @Sarut0biSasuke | 프롬프트 | — |
| [ODATANO Cardano hype edit](https://prompt-motion.com/maxalexweber-67688b) | @maxalexweber | 프롬프트 | — |
| [AI Arena product promo](https://prompt-motion.com/ezshine-c90d73) | @ezshine | 프롬프트 | — |
| [Motion design showreel](https://prompt-motion.com/samuel-spitz-974923) | @samuel_spitz | 프롬프트 | — |
| [Replica symmetry breaking whiteboard](https://prompt-motion.com/tak3sh8-be5012) | @tak3sh8 | 프롬프트 | — |
| [Full Stop figure sequence](https://prompt-motion.com/hbcoop-de365c) | @HBCoop_ | 프롬프트 | — |
| [Stock analysis app promo](https://prompt-motion.com/aistocksavvy-3fb9f5) | @AIStockSavvy | 프롬프트 | — |
| [Visual guides library launch](https://prompt-motion.com/techyoutbe-945b56) | @techyoutbe | 프롬프트 | — |
| [GravityDEX anime hype edit](https://prompt-motion.com/micheleharmonic-77628e) | @MicheleHarmonic | 프롬프트 | — |
| [Whiteboard skill tutorial](https://prompt-motion.com/lemomo-ai-0d9cff) | @lemomo_ai | 프롬프트 | — |
| [Moroccan political history timeline](https://prompt-motion.com/triglyceee-bd5b08) | @TrigLyceee | 프롬프트 | — |
| [Kinetic type showreel](https://prompt-motion.com/zheke-38deff) | @zheke | 프롬프트 | — |
| [Tennis game launch video](https://prompt-motion.com/deifosv-04e4d3) | @deifosv | 프롬프트 | — |
| [Flexprice motion showreel](https://prompt-motion.com/sudeepsd-1a3485) | @sudeepsd_ | 프롬프트 | — |
| [Tally product demo](https://prompt-motion.com/visheshbaghell-3aba37) | @VisheshBaghell | 프롬프트 | — |
| [Sherwood agentic hedge fund explainer](https://prompt-motion.com/imthatcarlos-e04bfe) | @imthatcarlos | 프롬프트 | — |
| [Mascot referral program promo](https://prompt-motion.com/paulo-kombucha-96431c) | @paulo_kombucha | 프롬프트 | — |
| [Steam new releases news recap](https://prompt-motion.com/gigabit-million-16b3a0) | @gigabit_million | 프롬프트 | — |
| [DistilBook product explainer](https://prompt-motion.com/sudo-kiran-6609ed) | @sudo_kiran | 프롬프트 | — |
| [Morphing UI states loop](https://prompt-motion.com/demonugc-4c5753) | @demonugc | 프롬프트 | — |
| [Supademo launch video](https://prompt-motion.com/jhylee95-e1152f) | @jhylee95 | 프롬프트 | — |
| [Norilu product launch video](https://prompt-motion.com/sachaarbonel-8f14f4) | @sachaarbonel | 프롬프트 | — |
| [Speech built as architecture](https://prompt-motion.com/gdgtify-287ddf) | @Gdgtify | 프롬프트 | — |
| [Five scroll-based sections](https://prompt-motion.com/ercankeskinx-ec2568) | @ercankeskinx | 프롬프트 | — |
| [fal motion design showreel](https://prompt-motion.com/influencer-seo-ce8c33) | @influencer_seo | 프롬프트 | — |
| [Trezio app motion reel](https://prompt-motion.com/agonaliu-466a8f) | @agonaliu_ | 프롬프트 | — |
| [Taxtello bookkeeping app film](https://prompt-motion.com/daniel-haida-8691d4) | @daniel_haida | 프롬프트 | — |
| [Badge unlock screen animation](https://prompt-motion.com/bthreeagency-b9b8d9) | @BThreeAgency | 프롬프트 | — |
| [Prompting mistakes video tutorial](https://prompt-motion.com/henkvaness-0e06af) | @henkvaness | 프롬프트 | — |
| [Motion designer portrait showreel](https://prompt-motion.com/ndhabarde11-f155b4) | @ndhabarde11 | 프롬프트 | — |
| [Kinetic type motion showreel](https://prompt-motion.com/topi-003-9ca6b5) | @_topi_003 | 프롬프트 | — |
| [Claude motion design showreel](https://prompt-motion.com/rendesr-86be44) | @rendesr | 프롬프트 | — |
| [Field guide site launch film](https://prompt-motion.com/deeprajo1-27fb9f) | @deeprajO1 | 프롬프트 | — |
| [Product intro synced to music](https://prompt-motion.com/bogdandragomir-35e024) | @BogdanDragomir | 프롬프트 | — |
| [Website analyzer product promo](https://prompt-motion.com/en-ra-81c6dd) | @en______ra | 프롬프트 | — |
| [Ondefica app motion reel](https://prompt-motion.com/jesscaroline7-1ff7cb) | @jesscaroline7 | 프롬프트 | — |
| [Second brain service promo](https://prompt-motion.com/theviableedge-9065be) | @TheViableEdge | 프롬프트 | — |
| [AIsa API key promo](https://prompt-motion.com/0xfemyn-e114d3) | @0xfemyn | 프롬프트 | — |
| [LiteLLM promo reel](https://prompt-motion.com/misbahsy-80eaec) | @MisbahSy | 프롬프트 | — |
| [Chunku product promo](https://prompt-motion.com/reyzostyle-b55864) | @reyzostyle | 프롬프트 | — |
| [AI data centre 3D film](https://prompt-motion.com/mdaman010-e7226a) | @mdaman010 | 프롬프트 | — |
| [Bold typographic motion showreel](https://prompt-motion.com/motiondsgnr-9dcfa6) | @motiondsgnr | 프롬프트 | — |
| [Studio1 intro showreel](https://prompt-motion.com/astrodevil-3f2054) | @Astrodevil_ | 프롬프트 | — |
| [Chuseok pixel night scene](https://prompt-motion.com/hoyoyoda-3a5c08) | @hoyoyoda | 프롬프트 | — |
| [Ren app launch video](https://prompt-motion.com/macrohou-33959d) | @macrohou | 프롬프트 | — |
| [Personal research intro reel](https://prompt-motion.com/madhav-xo-f97f20) | @Madhav_XO | 프롬프트 | — |
| [Three.js Skyraider aircraft model](https://prompt-motion.com/buildfastwithai-ed9447) | @BuildFastWithAI | 프롬프트 | — |
| [UK dubstep track with ASCII visuals](https://prompt-motion.com/rames-jusso-589f80) | @Rames_Jusso | 프롬프트 | — |
| [Anime maid dance showreel](https://prompt-motion.com/topi-003-b0e12c) | @_topi_003 | 프롬프트 | — |
| [Paper-style product launch film](https://prompt-motion.com/ik-builds-b8bdcf) | @ik_builds | 프롬프트 | — |
| [Developer portfolio site showreel](https://prompt-motion.com/wani-shola-16ca7a) | @wani_shola | 프롬프트 | — |
| [Flowdrive motion showreel](https://prompt-motion.com/manuelogomigo-f33ca9) | @manuelogomigo | 프롬프트 | — |
| [Pixel wizard crypto animation](https://prompt-motion.com/0xevinho-3777d8) | @0xEvinho | 프롬프트 | — |
| [Fiery samurai kata](https://prompt-motion.com/chrisjdimarco-f068db) | @chrisjdimarco | 프롬프트 | — |
| [FundMyCompute platform overview](https://prompt-motion.com/jayscambler-3f8889) | @JayScambler | 프롬프트 | — |
| [Bold Pilot SEO promo](https://prompt-motion.com/utopyaszx-1b2f94) | @utopyaszx | 프롬프트 | — |
| [SaaS launch video](https://prompt-motion.com/aschapmann-131210) | @aschapmann | 프롬프트 | — |
| [Step race app promo](https://prompt-motion.com/marklaunches-3b9492) | @marklaunches | 프롬프트 | — |
| [Type, form, space showreel](https://prompt-motion.com/web3wesley-7bb108) | @Web3Wesley | 프롬프트 | — |
| [Reflex brand motion reel](https://prompt-motion.com/reflex-cloud-72ffe5) | @reflex_cloud | 프롬프트 | — |
| [Sotto reading app explainer](https://prompt-motion.com/1stnoel-c20a89) | @1stnoel_ | 프롬프트 | — |
| [Animated space cartoon episode](https://prompt-motion.com/ryzoft-4f85bd) | @Ryzoft | 프롬프트 | — |
| [Animated short about a bug](https://prompt-motion.com/kamstudiolabs-c9bb28) | @KamStudioLabs | 프롬프트 | — |
| [Dubz Up motion showreel](https://prompt-motion.com/devius-maximus-beab45) | @Devius_Maximus | 프롬프트 | — |
| [Muse connector tracker promo](https://prompt-motion.com/elliot-garreffa-f334bc) | @elliot_garreffa | 프롬프트 | — |
| [Fitters Bible app promo](https://prompt-motion.com/adamdesgns-478d6d) | @Adamdesgns | 프롬프트 | — |
| [Studio website showreel](https://prompt-motion.com/andginja-333d32) | @andginja | 프롬프트 | — |
| [PicTwin AI app ad](https://prompt-motion.com/l3d1c-0e35a3) | @l3d1c | 프롬프트 | — |
| [Supasito launch video](https://prompt-motion.com/wozu-co-242285) | @wozu_co | 프롬프트 | — |
| [Indian civilisation history film](https://prompt-motion.com/buildfastwithai-53234e) | @BuildFastWithAI | 프롬프트 + 스킬 | [저장소](https://github.com/buildfastwithai/buildfast-skills/tree/main/generative-film-skill) |
| [Anime robot combining sequence](https://prompt-motion.com/allforbigfire-86ff3c) | @allforbigfire | 프롬프트 | — |
| [YouTube transcript product ad](https://prompt-motion.com/tstfully-0aa6b4) | @tstfully | 프롬프트 | — |
| [Bento.surf product video](https://prompt-motion.com/bizibeast-10f264) | @bizibeast | 프롬프트 | — |
| [Portfolio motion reel](https://prompt-motion.com/heyiammallik-e72d17) | @heyiammallik | 프롬프트 | — |
| [EyezOn 100 users thank-you](https://prompt-motion.com/sudiyasa-f48ac9) | @Sudiyasa_ | 프롬프트 | — |
| [Clay-style music video](https://prompt-motion.com/davidshulmanfl-371638) | @DavidShulmanFL | 프롬프트 | — |
| [Tengwang Pavilion moonlit river](https://prompt-motion.com/demitiyageekzen-7770ad) | @DemitiyaGeekzen | 프롬프트 | — |
| [The Last Light animated short](https://prompt-motion.com/faroukzy-9ff23e) | @faroukzy | 프롬프트 | — |
| [Kinetic type and particle showreel](https://prompt-motion.com/m1n9-k7-ff9ab9) | @m1n9_k7 | 프롬프트 | — |
| [QuickDesign brand promo](https://prompt-motion.com/quickdesignio-dd93d0) | @quickdesignio | 프롬프트 | — |
| [Black hole time story](https://prompt-motion.com/rebutonepress-810f78) | @RebutonePress | 프롬프트 | — |
| [Claude self-promo spot](https://prompt-motion.com/slvdev-64c45a) | @slvDev | 프롬프트 | — |
| [DistilBook product explainer](https://prompt-motion.com/sudo-kiran-4f8b59) | @sudo_kiran | 프롬프트 | — |
| [SaaS product launch video](https://prompt-motion.com/xelandre-363f00) | @xelandre__ | 프롬프트 | — |
| [Tented image gen product video](https://prompt-motion.com/justincooperman-e7bbc4) | @justincooperman | 프롬프트 | — |
| [Deliberately terrible motion showreel](https://prompt-motion.com/henkpoley-3d3407) | @HenkPoley | 프롬프트 | — |
| [Voice agent SaaS launch](https://prompt-motion.com/fractadev-149adc) | @FractaDev | 프롬프트 | — |
| [Matra caption app promo](https://prompt-motion.com/gautam-mer1-2ae354) | @gautam_mer1 | 프롬프트 | — |
| [Swiss-style motion showreel](https://prompt-motion.com/levabashidze-2d713a) | @levabashidze | 프롬프트 | — |
| [Quetzal social app reel](https://prompt-motion.com/miskinho-443898) | @miskinho_ | 프롬프트 | — |
| [Motion designer showreel](https://prompt-motion.com/zaqailo-212ad3) | @zaqailo | 프롬프트 | — |
| [Agent crew app launch](https://prompt-motion.com/anxuanng-dfe32f) | @anxuanng | 프롬프트 | — |
| [Claude motion designer showreel](https://prompt-motion.com/crazyalphaaa-bc7e75) | @CrazyAlphaaa | 프롬프트 | — |
| [Blue editorial motion showreel](https://prompt-motion.com/fionntobin-97b7af) | @fionntobin | 프롬프트 | — |
| [Parenting app hype video](https://prompt-motion.com/francoxavier33-d2dfd2) | @francoxavier33 | 프롬프트 | — |
| [Kinetic type showreel](https://prompt-motion.com/itsuki-dev-10942d) | @itsuki_dev | 프롬프트 | — |
| [Motion designer showreel](https://prompt-motion.com/kangaroohere-b10f8d) | @KangarooHere | 프롬프트 | — |
| [org2html product showreel](https://prompt-motion.com/kyonax-on-tech-aabc1d) | @kyonax_on_tech | 프롬프트 | — |
| [Cycle of life animation](https://prompt-motion.com/loicrambo-ad6830) | @loicRambo | 프롬프트 | — |
| [Gene Spectra promo](https://prompt-motion.com/madebyjmayala-b9204d) | @madebyjmayala | 프롬프트 | — |
| [Motion design principles reel](https://prompt-motion.com/tolgayhickiran-e90799) | @tolgayhickiran | 프롬프트 | — |
| [Prompt Motion site promo](https://prompt-motion.com/antonio-kodheli-490109) | @antonio_kodheli | 프롬프트 | — |
| [Photo retouch app promo](https://prompt-motion.com/oliahmed205-3e31c4) | @oliahmed205 | 프롬프트 | — |
| [Pixel art card battle game](https://prompt-motion.com/aisongman-71ffac) | @aisongman | 프롬프트 | — |
| [Motion designer showreel](https://prompt-motion.com/danilowm-d3720d) | @danilowm | 프롬프트 | — |
| [Email verification tool promo](https://prompt-motion.com/kmasiff-cc72cb) | @KmAsiff | 프롬프트 | — |
| [Email API product video](https://prompt-motion.com/paukraft-5b1dae) | @paukraft | 프롬프트 | — |
| [Pixel art LLM history](https://prompt-motion.com/pluginplay-3d4006) | @PluginPlay__ | 프롬프트 | — |
| [AllInvestView product promo](https://prompt-motion.com/rammanq-f5a90f) | @rammanq | 프롬프트 | — |
| [Nohandslabs brand promo](https://prompt-motion.com/robvjourney-ce3e1a) | @robvjourney | 프롬프트 | — |
| [Motion designer showreel](https://prompt-motion.com/vanshwtfff-db0466) | @VanshWTFFF | 프롬프트 | — |
| [Claude motion designer showreel](https://prompt-motion.com/3xtihor-0f6911) | @3xtihor | 프롬프트 | — |
| [Commotion app showreel](https://prompt-motion.com/amol909s-27533e) | @Amol909S | 프롬프트 | — |
| [Lidlezz app promo](https://prompt-motion.com/cansincengiz-me-cf68dd) | @cansincengiz_me | 프롬프트 | — |
| [Claude motion design reel](https://prompt-motion.com/ghinaiya-nirmal-5d8fec) | @ghinaiya_nirmal | 프롬프트 | — |
| [Code-only motion design reel](https://prompt-motion.com/johnsavage-ai-b091c0) | @johnsavage_ai | 프롬프트 | — |
| [Geometric motion designer showreel](https://prompt-motion.com/leonkohli-6dc01b) | @LeonKohli | 프롬프트 | — |
| [Crux motion design showreel](https://prompt-motion.com/marouanegazouzi-6071d5) | @marouanegazouzi | 프롬프트 | — |
| [ocrX app launch video](https://prompt-motion.com/mehul4795-4a7007) | @mehul4795 | 프롬프트 | — |
| [Motion design showreel](https://prompt-motion.com/safarkhanshuvo-ffd52d) | @safarkhanshuvo | 프롬프트 | — |
| [3D motion design showreel](https://prompt-motion.com/sahildesigner23-ee3155) | @sahildesigner23 | 프롬프트 | — |
| [Sketchbook animals come alive](https://prompt-motion.com/abderrahmen-g-9e8ed0) | @abderrahmen_g | 프롬프트 | — |
| [Backlink audit data promo](https://prompt-motion.com/palashbagchi11-0a4b6b) | @PalashBagchi11 | 프롬프트 | — |
| [Shadow theatre home story](https://prompt-motion.com/x4b47x-9cc84f) | @x4b47x | 프롬프트 | — |
| [Collision-driven music machine](https://prompt-motion.com/kamstudiolabs-447565) | @KamStudioLabs | 프롬프트 | — |
| [Venmo bill-splitting commercial](https://prompt-motion.com/msnandys-9d4221) | @msnandys | 프롬프트 | — |
| [Keyframe motion design reel](https://prompt-motion.com/grace-sunnyy-29bc61) | @Grace_sunnyy | 프롬프트 | — |
| [First & 10 yellow line explainer](https://prompt-motion.com/blueoctopusai-dd17bd) | @blueoctopusai | 프롬프트 | — |
| [Photon journey from the Sun](https://prompt-motion.com/apoorvjain25-d24184) | @apoorvjain25 | 프롬프트 | — |
| [Recipe brand 20th anniversary](https://prompt-motion.com/deebeeeff-50fcd0) | @deebeeeff | 프롬프트 | — |
| [GenVizu product launch](https://prompt-motion.com/listudio-820c7b) | @listudio | 프롬프트 | — |
| [sweetRegret app update reel](https://prompt-motion.com/thilina-a-891c09) | @thilina_a | 프롬프트 | — |
| [Motion designer showreel](https://prompt-motion.com/aichrislee-a6cb42) | @aichrislee | 프롬프트 | — |
| [Handwoven textiles brand explainer](https://prompt-motion.com/amitsingha89-150378) | @AmitSingha89 | 프롬프트 | — |
| [Recruiter self-intro reel](https://prompt-motion.com/blushpetal795-0c85c2) | @blushpetal795 | 프롬프트 | — |
| [Amazon wholesale pitch video](https://prompt-motion.com/ceowinkz-7c776b) | @ceowinkz | 프롬프트 | — |
| [Personal skills showreel](https://prompt-motion.com/ibrahimwasim240-809370) | @ibrahimwasim240 | 프롬프트 | — |
| [AgentHud project motion video](https://prompt-motion.com/jazzen-chen-4542ae) | @Jazzen_Chen | 프롬프트 | — |
| [CloudJoi search showcase](https://prompt-motion.com/lester-tyy-f897f7) | @lester_tyy | 프롬프트 | — |
| [Brieform product presentation](https://prompt-motion.com/majorbaguette-fb11d7) | @MajorBaguette | 프롬프트 | — |
| [What happens in one second](https://prompt-motion.com/nolkeeg-bf062e) | @nolkeeg | 프롬프트 | — |
| [Kinetic type self-portrait](https://prompt-motion.com/souravbhar871-61f424) | @souravbhar871 | 프롬프트 | — |
| [Chain.wtf pitch video](https://prompt-motion.com/spearwtf-3c1fd1) | @SPEARwtf | 프롬프트 | — |
| [Motion designer showreel](https://prompt-motion.com/teslachartz-c58b32) | @TeslaChartz | 프롬프트 | — |
| [FigPad product promo](https://prompt-motion.com/ai-baymax-0ef9dd) | @Ai_Baymax | 프롬프트 | — |
| [Shop chatbot mascot promo](https://prompt-motion.com/anas0ra-e57aea) | @anas0ra | 프롬프트 | — |
| [Database client launch video](https://prompt-motion.com/iammxfschr-d68f90) | @iamMXFSCHR | 프롬프트 | — |
| [Design portfolio video reel](https://prompt-motion.com/kikelopezdesign-7cc9e8) | @kikelopezdesign | 프롬프트 | — |
| [Lead Notifi product ad](https://prompt-motion.com/leadnotifi-e83f94) | @leadnotifi | 프롬프트 | — |
| [Risograph studio intro](https://prompt-motion.com/rneayan-474bcf) | @rneayan | 프롬프트 | — |
| [Oscilloscope-style studio motion graphic](https://prompt-motion.com/rneayan-ea6129) | @rneayan | 프롬프트 | — |
| [Synced lyrics motion video](https://prompt-motion.com/samaote-5e2fc2) | @samaote | 프롬프트 | — |
| [Kinetic shapes showreel](https://prompt-motion.com/shinskinakamoto-20190b) | @Shinskinakamoto | 프롬프트 | — |
| [Scrabble tile character story](https://prompt-motion.com/anilraok-eff262) | @Anilraok | 프롬프트 | — |
| [Ball escaping twelve rings](https://prompt-motion.com/kantamk-61f410) | @kantamk | 프롬프트 | — |
| [Token bucket rate limiter](https://prompt-motion.com/parkerrex-1a54fe) | @ParkerRex | 프롬프트 | — |
| [Datagran ChatGPT ads explainer](https://prompt-motion.com/charlesmendez-73b6e4) | @charlesmendez | 프롬프트 | — |
| [Festival lineup promo reel](https://prompt-motion.com/gonzalomacagno-2de1a9) | @GonzaloMacagno | 프롬프트 | — |
| [Lighthouse keeper silent short](https://prompt-motion.com/kamstudiolabs-0b0824) | @KamStudioLabs | 프롬프트 | — |
