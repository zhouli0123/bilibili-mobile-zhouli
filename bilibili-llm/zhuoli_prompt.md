# 开发指令记录（追加写入，禁止覆盖）

2026-12-05 | 严格根据实验指导书要求对应完成我的哔哩哔哩项目（LLM应用设计：前后端分离调用大模型 API，四选一方向）；文件二是报告不用完成读取就行 | GLM-5.3-Flash

2026-12-05 | 1（确认选题为方向一：基础 AI 聊天——多轮对话上下文、保留并压缩历史聊天记录） | GLM-5.3-Flash

2026-12-05 | 这个需要和我的三级项目bilibili-redesign/在一起，是手机端的，需要把这个加到我的项目里面（将AI聊天整合进手机端B站项目：ai.html+ai.css+zl_ai.js，后端改托管bilibili-redesign整站，index加悬浮入口，personal服务网格加AI助手） | GLM-5.3-Flash

2026-12-05 | 我的AI符不符合我的项目要求需不需要加几个功能（经审计确认指导书硬性项已全部达标后，按用户选定新增：SSE流式输出接口/api/ai/chat/stream+前端逐字渲染、Token用量统计（usage+会话累计totalTokens+气泡下统计行）、会话导出GET /api/zl_sessions/:id/export+抽屉⤓按钮下载txt、大模型60秒超时控制AbortSignal.timeout，另按要求git init首次提交） | GLM-5.3-Flash
2026-12-05 | 取消这个会话导出功能（移除 GET /api/zl_sessions/:id/export 接口及前端⤓导出按钮与相关样式，流式输出与Token统计保留） | GLM-5.3-Flash
2026-12-05 | 可以实现发送语音询问AI助手（对照指导书自选题目方向'录音和语音识别'：前端新增麦克风按钮，MediaRecorder录音最长30秒→新增POST /api/ai/asr接口（multer内存接收+转发硅基流动audio/transcriptions，SenseVoiceSmall模型）→识别文字自动填入输入框并发送，.env新增LLM_ASR_MODEL，依赖新增multer） | GLM-5.3-Flash
2026-12-05 | 为什么我说的话不能识别进去（排查：后端日志显示录音已送达但MediaRecorder的webm/opus格式被SenseVoiceSmall解码不完整识别成'Yeah.'；修复：前端改为Web Audio直接采集PCM降采样合成16kHz单声道WAV上传，录音仍限30秒，太短/空文本给出可见提示） | GLM-5.3-Flash
2026-12-05 | 我现在这个项目符不符合这个指导书，需不需要把这些文件放到一个前端目录下面（对照指导书逐条核查：功能全达标；按用户决定严格按指导书将前端目录 bilibili-redesign 改名为 frontend/，同步修改 server.js 托管路径、AGENTS.md 与 README 目录说明，git mv 保留历史） | GLM-5.3-Flash
2026-12-05 | 增加一个图像识别，要求是我在对话栏上传图像，AI可以找到同款的哔哩视频或者图片（新增POST /api/ai/vision接口：multer收图转base64转发硅基流动视觉模型Qwen/Qwen3-VL-8B-Instruct识别内容/出处，模型只输出纯关键词由前端encodeURIComponent生成B站搜索同款链接，用户消息以[图片识别请求]占位落库；前端输入栏新增图片按钮+缩略图气泡，.env新增LLM_VLM_MODEL） | GLM-5.3-Flash

2026-12-07 | 会员购那一页是这样的，然后我的，会员购点击哀鸿城破才是对应我现在项目的会员购商品详情页（新建 mall.html 会员购商城首页并按截图 1:1 还原：搜索栏/六个圆形入口/三个分类胶囊+全部/四张推荐卡/¥37新人券包倒计时/哀鸿与POPMART盲盒、直播、相机四张商品卡/底部导航；哀鸿卡 href=mall-detail.html 进入已有详情页；9 个页面底部导航「会员购」统一改指 mall.html，详情页用 data-alias 保持高亮；7 张商品图归入 frontend/images/picture/ 并英文命名，新增生成 mall_kicker_wushan.png，相机图裁切为横版条图去掉大面积留白） | GLM-5.3-Flash

2026-12-07 | 前面7张图片是关注页的图片，修改成对应的英语名称，一比一还原关注页，我的项目里面的关注页是热门页需要修改（新建 follow.html 关注页并按截图 1:1 还原：顶部「关注」标题+编辑按钮、全部/视频切换、最常访问横滑6位UP主含直播中角标、直播动态卡（黑底单词链+学语法背单词+156人看过浮层+转发评论点赞）、3条视频投稿动态、底部导航关注高亮；原图按内容裁切并英文命名 follow_avatar_guangsu/teacher/side/aiteach、follow_cover_neon/words 放入 frontend/images/picture；全站底部导航「关注」由 hot.html/空链接统一改为 follow.html，热门列表页仍为 hot.html 由首页「热门」频道进入） | GLM-5.3-Flash

2026-12-07 | 根据实验指导书要求完成哔哩哔哩三级项目：1.检查项目规则AGENTS.md符合指导书要求；2.结合实验指导书1:1还原截图页面（会员购、会员购详情、关注、登录、注册、搜索），登录注册要求鉴权可点击登录注册；3.在"我的"页面添加漫画入口并新建漫画页（还原哔哩哔哩漫画截图：推荐/排行/分类+日漫榜/国漫榜/免费榜）。均需符合实验指导书（页面JSON驱动、鉴权拦截、追加记录文档）| GLM-5.3-Flash
产出与修改：①AGENTS.md 补充 comic.html 目录条目、登录鉴权/SHA256 密码加密/手机号登录约定、会员购领券购买登录拦截约定，修正 zhuoli_prompt.md 位置描述；②后端新增 GET /api/comics 漫画榜单接口（新表 zl_comic 15条种子数据）、POST /api/user/sms-code 演示验证码接口、POST /api/user/phone-login 手机号验证码登录/自动注册接口（zl_user 加 zl_phone 列），修正 zl_db_init.sql 中 demo 用户密码哈希注释（原误写 MD5，改为 SHA256）；③login.html 按"登录即可体验完整功能"截图 1:1 重做（工具栏四图标+一键登录视图+账号密码表单视图，保留正则校验与 token 保持）；④register.html 按"手机号登录/注册"截图重做（+86 手机号输入+水滴动画+验证登录两步流程+自动注册，账号密码登录/注册切换视图）；⑤personal.html 增加未登录引导态还原与登录态切换，"我的服务"漫画入口指向 comic.html；⑥新建 comic.html 漫画页（推荐/排行/分类三 tab、日漫榜/国漫榜/免费榜接口驱动、前三名大数字榜单、底部漫画 App 下载条）；⑦search.html 补热搜角标（新/首发/独家/热）、搜索历史垃圾桶/折叠图标、搜索发现换一批/隐藏、底部反馈按钮；⑧mall.html 搜索框蓝描边、分类胶囊加箭头、圆形入口改横滑；mall-detail.html 返回改指 mall.html、领券/购买未登录拦截跳登录页；⑨follow.html 全部/视频切换改为灰色圆角分段按钮；⑩追加 zl_interface.md 三个新接口、zl_database.md 建表与加列 SQL | GLM-5.3-Flash
