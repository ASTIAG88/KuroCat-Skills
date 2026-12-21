(function () {
  'use strict';

  // ---------------- 目的地数据 ----------------
  // 34 座城市：4 直辖市 + 22 省会 + 5 自治区首府 + 香港/澳门两个特别行政区 + 台北；dir/km 是从华东出发的大致方位与距离，只作迷雾线索
  // 词条按 intro → sights → foods → heritage 顺序逐张解锁
  var DEST = [
    { id: 'beijing', zh: '北京', en: 'Beijing', dir: '北', km: 1250, sky: ['#f6d3ae', '#b5544a'], shape: 'palace', gift: '糖葫芦', pal: '小麻雀',
      intro: '宫墙一层层套着，墙外又是另一片城。',
      sights: ['故宫角楼', '长城', '南锣鼓巷'], foods: ['卤煮火烧', '豆汁儿'], heritage: ['景泰蓝制作技艺'] },
    { id: 'tianjin', zh: '天津', en: 'Tianjin', dir: '北', km: 1100, sky: ['#cfe0ef', '#7fa8c9'], shape: 'block', gift: '麻花', pal: '海鸥',
      intro: '早市一过，整座城就慢下来了。',
      sights: ['五大道', '海河', '意式风情街'], foods: ['煎饼果子', '耳朵眼炸糕'], heritage: ['杨柳青木版年画'] },
    { id: 'shijiazhuang', zh: '石家庄', en: 'Shijiazhuang', dir: '西北', km: 1150, sky: ['#efe2c6', '#b8a274'], shape: 'wall', gift: '缸炉烧饼', pal: '燕子',
      intro: '火车拉来的城市，站台比街市还热闹。',
      sights: ['赵州桥', '正定古城', '隆兴寺'], foods: ['缸炉烧饼', '金凤扒鸡'], heritage: ['藁城宫灯'] },
    { id: 'taiyuan', zh: '太原', en: 'Taiyuan', dir: '西北', km: 1250, sky: ['#f3dcc4', '#b98b5f'], shape: 'tower', gift: '老陈醋', pal: '麻雀',
      intro: '醋味在巷子里散不开。',
      sights: ['晋祠', '双塔寺', '蒙山大佛'], foods: ['刀削面', '过油肉'], heritage: ['老陈醋酿制技艺'] },
    { id: 'hohhot', zh: '呼和浩特', en: 'Hohhot', dir: '西北', km: 1650, sky: ['#dfe9cf', '#87a878'], shape: 'plateau', gift: '奶茶', pal: '小羊',
      intro: '风是从草原那头吹过来的。',
      sights: ['大召寺', '五塔寺', '郊外草原'], foods: ['烧麦', '手把肉'], heritage: ['蒙古族长调民歌'] },
    { id: 'shenyang', zh: '沈阳', en: 'Shenyang', dir: '北', km: 1700, sky: ['#e8d9c8', '#9a7f66'], shape: 'palace', gift: '不老林糖', pal: '松鼠',
      intro: '皇城根下，老厂房的烟囱也还立着。',
      sights: ['沈阳故宫', '张氏帅府', '中街'], foods: ['老边饺子', '熏鸡架'], heritage: ['二人转'] },
    { id: 'changchun', zh: '长春', en: 'Changchun', dir: '北', km: 2000, sky: ['#e6eef5', '#9db6cc'], shape: 'snow', gift: '冻梨', pal: '小鹿',
      intro: '电影厂的灯，比路灯亮得早。',
      sights: ['净月潭', '伪满皇宫', '长影旧址'], foods: ['雪衣豆沙', '冻梨'], heritage: ['黄龙戏'] },
    { id: 'harbin', zh: '哈尔滨', en: 'Harbin', dir: '北', km: 2200, sky: ['#dce8f6', '#8aa7c7'], shape: 'snow', gift: '红肠', pal: '雪鸮',
      intro: '雪落下来，把房子盖成了奶油。',
      sights: ['中央大街', '索菲亚教堂', '太阳岛'], foods: ['锅包肉', '马迭尔冰棍'], heritage: ['桦树皮制作技艺'] },
    { id: 'shanghai', zh: '上海', en: 'Shanghai', dir: '北', km: 200, sky: ['#e7dfe9', '#8e7fa0'], shape: 'block', gift: '梨膏糖', pal: '白鸽',
      intro: '弄堂口的风，比外滩还凉快。',
      sights: ['外滩', '武康路', '豫园'], foods: ['生煎', '小笼'], heritage: ['顾绣'] },
    { id: 'nanjing', zh: '南京', en: 'Nanjing', dir: '北', km: 400, sky: ['#f0e6d2', '#a08a6a'], shape: 'wall', gift: '盐水鸭', pal: '喜鹊',
      intro: '梧桐把街遮成一条绿色的拱。',
      sights: ['中山陵', '秦淮河', '明城墙'], foods: ['盐水鸭', '鸭血粉丝汤'], heritage: ['南京云锦木机妆花手工织造技艺'] },
    { id: 'hangzhou', zh: '杭州', en: 'Hangzhou', dir: '西', km: 150, sky: ['#dfeadf', '#7fa98a'], shape: 'bridge', gift: '龙井', pal: '白鹭',
      intro: '一半在西湖里，一半在巷子深处。',
      sights: ['西湖十景', '灵隐寺', '龙井村'], foods: ['片儿川', '定胜糕'], heritage: ['西湖绸伞制作技艺'] },
    { id: 'hefei', zh: '合肥', en: 'Hefei', dir: '西北', km: 500, sky: ['#e9e4ef', '#8f88a8'], shape: 'block', gift: '烘糕', pal: '麻雀',
      intro: '包公祠的荷叶长得比人还高。',
      sights: ['包公园', '逍遥津', '三河古镇'], foods: ['庐州烤鸭', '三河米饺'], heritage: ['庐剧'] },
    { id: 'fuzhou', zh: '福州', en: 'Fuzhou', dir: '西南', km: 600, sky: ['#e7e2d0', '#9c8f6a'], shape: 'tower', gift: '茉莉花茶', pal: '白鹳',
      intro: '榕树的气根垂下来，扫到肩膀。',
      sights: ['三坊七巷', '鼓山', '西湖公园'], foods: ['鱼丸', '锅边糊'], heritage: ['寿山石雕'] },
    { id: 'nanchang', zh: '南昌', en: 'Nanchang', dir: '西', km: 700, sky: ['#f0e3cf', '#ad8f63'], shape: 'tower', gift: '米粉', pal: '江鸥',
      intro: '赣江的水位涨了又退，桥一直亮着。',
      sights: ['滕王阁', '绳金塔', '八一广场'], foods: ['拌粉', '瓦罐汤'], heritage: ['南昌瓷板画'] },
    { id: 'jinan', zh: '济南', en: 'Jinan', dir: '北', km: 900, sky: ['#e3eef0', '#89a9b2'], shape: 'bridge', gift: '甜沫', pal: '小鸭',
      intro: '泉水咕嘟咕嘟，像底下有人在烧水。',
      sights: ['趵突泉', '大明湖', '千佛山'], foods: ['甜沫', '把子肉'], heritage: ['吕剧'] },
    { id: 'zhengzhou', zh: '郑州', en: 'Zhengzhou', dir: '西北', km: 1100, sky: ['#eee6d6', '#a3937a'], shape: 'block', gift: '烩面', pal: '麻雀',
      intro: '铁路从城中间穿过去，夜里也在响。',
      sights: ['二七纪念塔', '河南博物院', '少林寺'], foods: ['烩面', '胡辣汤'], heritage: ['豫剧'] },
    { id: 'wuhan', zh: '武汉', en: 'Wuhan', dir: '西', km: 850, sky: ['#e6e9f2', '#8494b8'], shape: 'bridge', gift: '热干面', pal: '江豚',
      intro: '长江把城分成两半，热气在中间。',
      sights: ['黄鹤楼', '东湖', '汉口江滩'], foods: ['热干面', '豆皮'], heritage: ['汉绣'] },
    { id: 'changsha', zh: '长沙', en: 'Changsha', dir: '西南', km: 1000, sky: ['#f2e3dc', '#b5786a'], shape: 'block', gift: '臭豆腐', pal: '小山雀',
      intro: '夜里十二点，街上还在排队。',
      sights: ['橘子洲', '岳麓山', '坡子街'], foods: ['臭豆腐', '糖油粑粑'], heritage: ['湘绣'] },
    { id: 'guangzhou', zh: '广州', en: 'Guangzhou', dir: '西南', km: 1200, sky: ['#eee6d2', '#a39572'], shape: 'block', gift: '早茶点心', pal: '白鹭',
      intro: '早茶能从早上一直喝到中午。',
      sights: ['陈家祠', '沙面', '珠江边'], foods: ['肠粉', '双皮奶'], heritage: ['广绣'] },
    { id: 'nanning', zh: '南宁', en: 'Nanning', dir: '西南', km: 1500, sky: ['#e2edd8', '#86a871'], shape: 'tower', gift: '老友粉', pal: '白头鹎',
      intro: '绿得看不见马路牙子。',
      sights: ['青秀山', '民歌湖', '三街两巷'], foods: ['老友粉', '酸嘢'], heritage: ['壮锦'] },
    { id: 'haikou', zh: '海口', en: 'Haikou', dir: '西南', km: 1900, sky: ['#e2f0f1', '#7fb0b8'], shape: 'sea', gift: '清补凉', pal: '海鸥',
      intro: '海风把椰子树吹成斜的。',
      sights: ['骑楼老街', '假日海滩', '火山口'], foods: ['清补凉', '海南粉'], heritage: ['琼剧'] },
    { id: 'chongqing', zh: '重庆', en: 'Chongqing', dir: '西南', km: 1600, sky: ['#f1dfd8', '#b06a5e'], shape: 'block', gift: '火锅底料', pal: '山雀',
      intro: '楼是竖着长的，路是绕着修出来的。',
      sights: ['洪崖洞', '长江索道', '磁器口'], foods: ['小面', '酸辣粉'], heritage: ['川江号子'] },
    { id: 'chengdu', zh: '成都', en: 'Chengdu', dir: '西南', km: 1900, sky: ['#e9e4d4', '#9d916f'], shape: 'wall', gift: '盖碗茶', pal: '小熊猫',
      intro: '茶碗盖一磕，一天就过去一半。',
      sights: ['宽窄巷子', '人民公园', '武侯祠'], foods: ['担担面', '龙抄手'], heritage: ['蜀锦织造技艺'] },
    { id: 'guiyang', zh: '贵阳', en: 'Guiyang', dir: '西南', km: 1700, sky: ['#e4ecdc', '#87a174'], shape: 'plateau', gift: '丝娃娃', pal: '白鹭',
      intro: '下雨天比晴天多，伞是随身带的。',
      sights: ['甲秀楼', '黔灵山', '青岩古镇'], foods: ['丝娃娃', '肠旺面'], heritage: ['苗绣'] },
    { id: 'kunming', zh: '昆明', en: 'Kunming', dir: '西南', km: 2200, sky: ['#e8f0e2', '#8fb489'], shape: 'water', gift: '鲜花饼', pal: '红嘴鸥',
      intro: '一年四季都在开花。',
      sights: ['翠湖', '滇池', '斗南花市'], foods: ['鲜花饼', '过桥米线'], heritage: ['滇剧'] },
    { id: 'lhasa', zh: '拉萨', en: 'Lhasa', dir: '西南', km: 3300, sky: ['#e8edf3', '#8f9dbb'], shape: 'palace', gift: '甜茶', pal: '岩羊',
      intro: '太阳很近，云走得很快。',
      sights: ['布达拉宫', '八廓街', '大昭寺'], foods: ['甜茶', '藏面'], heritage: ['唐卡'] },
    { id: 'xian', zh: '西安', en: "Xi'an", dir: '西北', km: 1400, sky: ['#f0e3cd', '#a8834f'], shape: 'wall', gift: '肉夹馍', pal: '麻雀',
      intro: '城墙根下，风把面皮吹凉了。',
      sights: ['古城墙', '大雁塔', '回民街'], foods: ['肉夹馍', '凉皮'], heritage: ['秦腔'] },
    { id: 'lanzhou', zh: '兰州', en: 'Lanzhou', dir: '西北', km: 1900, sky: ['#efe3d4', '#a98a67'], shape: 'bridge', gift: '牛肉面', pal: '河鸥',
      intro: '黄河从城中间过，桥是百年老桥。',
      sights: ['中山桥', '黄河母亲像', '白塔山'], foods: ['牛肉面', '灰豆子'], heritage: ['兰州太平鼓'] },
    { id: 'xining', zh: '西宁', en: 'Xining', dir: '西北', km: 2200, sky: ['#e6ece0', '#8ea483'], shape: 'plateau', gift: '牦牛酸奶', pal: '小牦牛',
      intro: '高原的风把经幡吹得一直响。',
      sights: ['塔尔寺', '东关清真寺', '青海湖'], foods: ['牦牛酸奶', '羊肠面'], heritage: ['土族盘绣'] },
    { id: 'yinchuan', zh: '银川', en: 'Yinchuan', dir: '西北', km: 1800, sky: ['#eae7d8', '#a29b74'], shape: 'plateau', gift: '枸杞', pal: '沙狐',
      intro: '远处的山一直在那里，颜色很淡。',
      sights: ['西夏王陵', '沙湖', '镇北堡'], foods: ['手抓羊肉', '羊杂碎'], heritage: ['贺兰砚制作技艺'] },
    { id: 'urumqi', zh: '乌鲁木齐', en: 'Urumqi', dir: '西北', km: 3800, sky: ['#e7eaf0', '#93a1b7'], shape: 'snow', gift: '葡萄干', pal: '旱獭',
      intro: '天山就在城边上，春天雪水下来。',
      sights: ['大巴扎', '天山天池', '红山公园'], foods: ['大盘鸡', '抓饭'], heritage: ['十二木卡姆'] },
    // 1.6.0：补上香港、澳门两个特别行政区与台北
    { id: 'hongkong', zh: '香港', en: 'Hong Kong', dir: '南', km: 1250, sky: ['#cfe3f2', '#4f7fa8'], shape: 'bridge', gift: '一盒蛋挞', pal: '海鸥',
      intro: '海风从楼缝里穿过来，船笛一直响。',
      sights: ['维多利亚港', '太平山顶', '天星小轮'], foods: ['蛋挞', '云吞面'], heritage: ['凉茶配制技艺'] },
    { id: 'macau', zh: '澳门', en: 'Macao', dir: '南', km: 1200, sky: ['#f6e2c4', '#c08a52'], shape: 'block', gift: '一盒杏仁饼', pal: '鸽子',
      intro: '石板路窄窄的，前边是教堂，后边是饼家。',
      sights: ['大三巴牌坊', '妈阁庙', '官也街'], foods: ['杏仁饼', '猪扒包'], heritage: ['神香制作技艺'] },
    { id: 'taipei', zh: '台北', en: 'Taipei', dir: '东南', km: 780, sky: ['#e5e8f2', '#7c88b4'], shape: 'tower', gift: '一盒凤梨酥', pal: '小松鼠',
      intro: '雨说下就下，街上的人都不撑伞。',
      sights: ['101 大楼', '象山', '士林夜市'], foods: ['凤梨酥', '牛肉面'], heritage: ['文山包种茶制作技艺'] },
  ];

  var RARITY = {
    common: { zh: '普通', en: 'Common', cls: 'r-common', color: '#b7ae9b' },
    rare: { zh: '少见', en: 'Rare', cls: 'r-rare', color: '#5b86b3' },
    epic: { zh: '稀有', en: 'Epic', cls: 'r-epic', color: '#d2a136' },
    legend: { zh: '传说', en: 'Legend', cls: 'r-legend', color: '#a97cd6' },
  };
  var RARITY_KEYS = ['common', 'rare', 'epic', 'legend'];

  // ---------------- 1.7.0 收藏墙：8 个地区分栏 ----------------
  // 只做展示分组，不改城市数据；34 城全部落在这 8 组里
  var REGIONS = [
    { k: 'north', zh: '华北', en: 'North', ids: ['beijing', 'tianjin', 'shijiazhuang', 'taiyuan', 'hohhot'] },
    { k: 'ne', zh: '东北', en: 'Northeast', ids: ['shenyang', 'changchun', 'harbin'] },
    { k: 'east', zh: '华东', en: 'East', ids: ['shanghai', 'nanjing', 'hangzhou', 'hefei', 'fuzhou', 'nanchang', 'jinan'] },
    { k: 'central', zh: '华中', en: 'Central', ids: ['zhengzhou', 'wuhan', 'changsha'] },
    { k: 'south', zh: '华南', en: 'South', ids: ['guangzhou', 'nanning', 'haikou'] },
    { k: 'sw', zh: '西南', en: 'Southwest', ids: ['chongqing', 'chengdu', 'guiyang', 'kunming', 'lhasa'] },
    { k: 'nw', zh: '西北', en: 'Northwest', ids: ['xian', 'lanzhou', 'xining', 'yinchuan', 'urumqi'] },
    { k: 'hmt', zh: '港澳台', en: 'HK · Macao · Taipei', ids: ['hongkong', 'macau', 'taipei'] },
  ];

  // 最高档位折成 1–4 颗星，格子上直接看得见「这一城最好收到过什么」
  var STAR_OF = { common: 1, rare: 2, epic: 3, legend: 4 };

  // 1.3.0 彩蛋：每座城的私人视角一句话（不进词条、不影响解锁，纯叙述）
  var CITY_EGG = {
    beijing: '在角楼下数了很久的脊兽，一共九只。',
    tianjin: '白听了一段相声，笑到忘了拍照。',
    shijiazhuang: '在站台上等了一趟它没坐上的车。',
    taiyuan: '被巷子里的醋香熏得打了个喷嚏。',
    hohhot: '躺在草地上听风，风也在听它。',
    shenyang: '跟着大爷在广场上看了半小时秧歌。',
    changchun: '在电影厂门口盯着旧海报看了很久。',
    harbin: '舔了一下铁栏杆，立刻后悔了。',
    shanghai: '在弄堂里被晾衣杆滴了两滴水。',
    nanjing: '梧桐叶落了一身，也没舍得抖。',
    hangzhou: '在断桥上站了很久，没等到雪。',
    hefei: '荷叶大得能当伞撑。',
    fuzhou: '榕树下打盹，被蚊子当成了晚饭。',
    nanchang: '在江边看灯，一直看到灯灭。',
    jinan: '伸手试了试泉水，比想象中暖。',
    zhengzhou: '在站前广场听了半夜的火车声。',
    wuhan: '过江轮渡上，风把它的毛吹成了中分。',
    changsha: '排队买了一串臭豆腐，辣到跳脚。',
    guangzhou: '在茶楼坐了一上午，被续了六次水。',
    nanning: '在骑楼下躲雨，顺便认识了三只猫。',
    haikou: '椰子掉下来的声音把它的魂吓丢一半。',
    chongqing: '爬了三百级台阶，才发现走错了楼。',
    chengdu: '在茶馆的竹椅上瘫了一下午。',
    guiyang: '雨说来就来，它被淋成了落汤猫。',
    kunming: '在花市被花香熏得直打喷嚏。',
    lhasa: '跟着人流绕了一圈，脚步自己就慢了。',
    xian: '在城墙根下啃了一个比脸还大的馍。',
    lanzhou: '蹲在桥头看黄河，看了很久都没动。',
    xining: '风把经幡吹得一直响，它一直抬头。',
    yinchuan: '从沙丘上滚下来，抖了半天耳朵。',
    urumqi: '在大巴扎被人塞了两颗葡萄干试吃。',
    hongkong: '在天星小轮上吹了一路海风，毛全朝后倒。',
    macau: '在大三巴前吃了两块饼，碎渣掉了一地。',
    taipei: '在夜市排了半小时，只为一块凤梨酥。',
  };

  // 路上遇到的事：weight 越大越常见，可携带小物或同伴
  var EGGS = [
    { k: 'postman', w: 8, zh: '帮邮局师傅送了一封信，换来一颗水果糖', x: '一颗水果糖' },
    { k: 'samecat', w: 8, zh: '遇到一只同样在旅行的猫，一起走了两站路', pal: '铃铛猫' },
    { k: 'auntie', w: 7, zh: '街边阿姨硬塞了两个橘子，说猫也得吃水果', x: '两个橘子' },
    { k: 'lost', w: 7, zh: '坐错了一趟车，绕了远路，倒看见没计划看的风景' },
    { k: 'photo', w: 7, zh: '被游客当成景点拍了好几张，它还摆了个姿势' },
    { k: 'nap', w: 6, zh: '在便利店门口的空纸箱里睡了一觉，梦里还在赶路' },
    { k: 'rain', w: 6, zh: '碰上突如其来的雨，躲在屋檐下看了一下午水帘' },
    { k: 'grandma', w: 6, zh: '一位奶奶摸了很久它的头，说像她以前养的那只' },
    { k: 'guard', w: 6, zh: '和小区门口的保安大叔混熟了，准它在值班室蹭暖气' },
    { k: 'kid', w: 6, zh: '小朋友分它半个冰淇淋，代价是当十分钟坐骑' },
    { k: 'oldcard', w: 5, zh: '旧书摊翻出一张几十年前的明信片，摊主送给它', x: '一张旧明信片' },
    { k: 'busker', w: 5, zh: '听街头艺人唱完一首歌，换回一张手写歌单', x: '一张手写歌单' },
    { k: 'stray', w: 5, zh: '把半个面包分给了一只瘸腿的流浪狗', x: '一根蹭来的狗毛' },
    { k: 'reunion', w: 4, zh: '在老街上撞见去年认识的那只猫，对方装作不认识它' },
  ];

  // 路上顺手捡的小东西（背包里单独一格）
  var TRINKETS = [
    { n: '一张地铁票根', w: 7 },
    { n: '一片压干的银杏叶', w: 6 },
    { n: '一小枝干桂花', w: 6 },
    { n: '一根糖葫芦的木签', w: 6 },
    { n: '一块被水磨圆的小石头', w: 6 },
    { n: '一截写废的粉笔头', w: 5 },
    { n: '半张画着地图的便签', w: 5 },
    { n: '一枚磨旧的硬币', w: 4 },
    { n: '庙里求来的一根红绳', w: 4 },
    { n: '一片薄薄的碎瓷', w: 4 },
    { n: '一小把晒干的花瓣', w: 4 },
    { n: '一撮石阶上的青苔', w: 3 },
  ];

  // ---------------- 1.6.0 行李三件套 ----------------
  // 出门带一件，影响路上遇到的事、小物与明信片
  var LUGGAGE = [
    { k: 'umbrella', zh: '伞', en: 'Umbrella', icon: '☂', tip: '带上它，雨天淋不到、精神不扣；明信片照样带雨痕' },
    { k: 'camera', zh: '相机', en: 'Camera', icon: '📷', tip: '遇见的事更多，明信片多一格小照片' },
    { k: 'coins', zh: '零钱', en: 'Coins', icon: '💰', tip: '路上捡到小物的概率明显变高' },
  ];

  // ---------------- 1.6.0 途中来信 ----------------
  // 旅途中不定时发一条，可以在来信里回它一句
  var LETTER_POOL = {
    safe: [
      '到了，车还没开，先在这儿坐一会儿。',
      '刚下车，站前广场风有点大，我贴着墙走。',
      '找了个背风的角落歇脚，毛被吹得乱七八糟。',
      '走了半天，脚垫有点热，先停一停。',
      '跟着人流走了一段，暂时分不清东南西北。',
    ],
    happen: [
      '刚才被一只狗追了两步，我跑得很快，没事。',
      '在路口等了三个红灯才过去，红灯对我太不友好。',
      '路过一条巷子，里面全是饭菜味，我站了很久。',
      '有人蹲下来摸我，摸完还说了句「好乖」，我不承认。',
      '看见一只跟我花色差不多的猫，我们对视了三秒。',
      '在台阶上坐着，风把一片叶子吹到了我爪子上。',
      '差点上错车，门关到一半我才跳下来。',
    ],
    boast: [
      '拍到一张挺好看的，回去给你看。',
      '找了个视野最好的位置趴着，谁也别想赶我走。',
      '今天这身毛，在光底下应该是好看的。',
    ],
    miss: [
      '家里的猫粮还有吗，别都吃完了。',
      '有点想窗台那张垫子了。',
      '你还在忙吗，忙完记得起来走走。',
      '出来久了，忽然想听听家里的声音。',
    ],
    ask: [
      '今晚吃啥，给我留一口。',
      '你猜我现在在哪？提示：有好多台阶。',
      '要不要我给你带点什么回去？',
    ],
    // 1.8.0：真的会求助，也真的会等
    help: [
      '伞好像落在刚才那家店了，我在门口等一会儿。',
      '零钱不太够了，回程的车票还差一点。',
      '绕了两圈没找到回客栈的路，这些巷子长得都一样。',
      '爪子上扎了根小刺，走一步疼一下。',
      '手机快没电了，我不敢再乱拍。',
    ],
    help2: [
      '等了很久没等到你回话，后来自己问路问到了，就是绕了好远。',
      '没人回我，我把兜里最后两个硬币凑了凑，勉强够。',
      '我自己把刺咬掉了，有点疼，不过能走。',
      '后来是客栈老板借了我充电器，人挺好的。',
    ],
    homesick: [
      '走了一天，忽然很想吃你煮的那个。',
      '客栈的被子有点潮，闻到味道就想起家里晒过的垫子。',
      '有点想回去了，不过还没玩够。',
      '刚才看见一户人家窗户亮着，站那儿看了挺久。',
    ],
    weather: [
      '下雪了，落在毛上不化，我抖了三次。',
      '雾很大，前面十步就看不清了。',
      '风把我吹得斜着走，尾巴一直贴着地。',
      '下雨了，我躲在人家的门檐底下，半点没淋着。',
      '太阳晒得石阶发烫，我换了个更靠里的位置。',
    ],
    back: [
      '还有一小时到，给我留盏灯。',
      '已经在回程的车上了，快到了。',
      '下车了，正往家走，别担心。',
      '快到家了，路上有点犯困。',
    ],
  };

  // 1.8.0 求助信专用：帮它 / 让它自己想办法
  var LETTER_REPLIES_HELP = [
    { k: 'aid', zh: '帮它一把', tip: '这趟会顺一些，它也会高兴一点', line: '我回了它一句：我马上想办法' },
    { k: 'self', zh: '自己想办法', tip: '它会照做，但会有点失落', line: '我回了它一句：你自己想想办法' },
  ];

  function replyShortHelp(k) {
    return k === 'aid' ? t().effAidShort : t().effSelfShort;
  }

  var LETTER_REPLIES = [
    { k: 'hurry', zh: '快回来', en: 'Home soon', line: '我回了它一句：快点回来', tip: '剩下的路缩短一成' },
    { k: 'enjoy', zh: '多玩会儿', en: 'Stay a while', line: '我回了它一句：多玩会儿', tip: '这张明信片更容易出好档' },
    { k: 'treat', zh: '带点好吃的', en: 'Bring snacks', line: '我回了它一句：带点好吃的', tip: '更容易多带回一件小物' },
  ];

  // 1.8.0：来信不再卡在 4 个固定进度点，改成每趟现排一张随机时间表
  var LETTER_MIN_GAP_MIN = 20; // 两条之间至少隔 20 分钟
  var LETTER_HELP_WAIT_MIN = 90; // 求助信等 90 分钟，没回就自己想办法
  var LETTER_CALM_MIN = 60; // 一小时没回，它自己找个台阶下

  // 出门时段（决定明信片第一句的口气）
  var SLOTS = {
    late: { zh: '后半夜', en: 'Late at night' },
    dawn: { zh: '天没亮', en: 'Before dawn' },
    morning: { zh: '清早', en: 'Early morning' },
    noon: { zh: '正午', en: 'At noon' },
    afternoon: { zh: '午后', en: 'In the afternoon' },
    dusk: { zh: '傍晚', en: 'At dusk' },
    night: { zh: '夜里', en: 'At night' },
    rain: { zh: '下雨的午后', en: 'On a rainy afternoon' },
  };

  // 1.4.0 熟客：同一座城收到第 3 张起，第二行换成「老板还记得它」这类句子
  var CITY_REGULAR = {
    beijing: '糖葫芦摊主认得它，给挑了一串山楂最大的。',
    tianjin: '相声园子的师傅记得它，留了个正对台口的位置。',
    shijiazhuang: '站台卖缸炉烧饼的大姐记得它，多给了一个。',
    taiyuan: '老醋坊的掌柜记得它，让它闻了新开的那缸。',
    hohhot: '奶茶铺的老板娘记得它，加了双份奶皮子。',
    shenyang: '饺子馆的师傅记得它，顺手多送了半笼。',
    changchun: '卖冻梨的老伯记得它，从冰窖里挑了最甜那个。',
    harbin: '红肠铺子的人记得它，切了一小片让它尝。',
    shanghai: '弄堂口的阿姨记得它，说这只猫上次也来躲过雨。',
    nanjing: '盐水鸭的摊主记得它，给它留了一块鸭脯。',
    hangzhou: '面馆老板还记得它，多给了一勺浇头。',
    hefei: '烘糕铺的老两口记得它，塞了一包刚出炉的。',
    fuzhou: '茶铺的人记得它，泡了第二道茉莉花茶给它闻。',
    nanchang: '拌粉摊的阿姨记得它，辣椒只放了一点点。',
    jinan: '泉边打水的大爷记得它，舀了一勺让它喝。',
    zhengzhou: '烩面馆的师傅记得它，面扯得比上次还宽。',
    wuhan: '热干面的摊子记得它，芝麻酱多抹了一层。',
    changsha: '臭豆腐摊的老板记得它，说这猫吃得比人还辣。',
    guangzhou: '茶楼的伙计记得它，推车经过时留了一笼虾饺。',
    nanning: '老友粉的老板记得它，酸笋照旧多放。',
    haikou: '清补凉的摊主记得它，椰奶多加了一勺。',
    chongqing: '小面摊的老板记得它，说这只猫上次被辣哭了。',
    chengdu: '茶馆的伙计记得它，竹椅还留在老位置。',
    guiyang: '丝娃娃的摊主记得它，专门包了一个不辣的。',
    kunming: '花市的老板娘记得它，递了一枝当天最新鲜的。',
    lhasa: '甜茶馆的老板记得它，杯子又给满上了。',
    xian: '肉夹馍的师傅记得它，馍烙得比平时焦一点。',
    lanzhou: '牛肉面馆的人记得它，说这猫每次都要毛细。',
    xining: '酸奶铺的阿姨记得它，多撒了一把白糖。',
    yinchuan: '卖枸杞的大叔记得它，塞了一小袋让它爪着走。',
    urumqi: '大巴扎的摊主记得它，抓饭里多给了一块羊肉。',
    hongkong: '茶餐厅的伙计认得它，冻柠茶少冰照旧。',
    macau: '饼家的阿姨记得它，多塞了一块刚出炉的。',
    taipei: '夜市的摊主记得它，卤汁多给了一勺。',
  };

  // 1.4.0 公历节日（MM-DD）
  var FEST_FIXED = {
    '01-01': { n: '元旦', l: '新年第一天，它在广场看人放气球。' },
    '02-14': { n: '情人节', l: '街上的花比平时贵了三倍，它只是看看。' },
    '04-01': { n: '愚人节', l: '它被路边一只假猫骗了，绕着转了三圈。' },
    '05-01': { n: '劳动节', l: '大家都放假了，街上比平时热闹。' },
    '05-04': { n: '青年节', l: '广场上全是拍照的年轻人，它混在里头。' },
    '06-01': { n: '儿童节', l: '公园里的气球比它脑袋还大。' },
    '09-10': { n: '教师节', l: '学校门口的花摊生意特别好。' },
    '10-01': { n: '国庆节', l: '街上挂满了旗子，它抬头看了很久。' },
    '11-11': { n: '双十一', l: '快递堆在门口，比它还高。' },
    '12-24': { n: '平安夜', l: '店里在放圣诞歌，它听得很认真。' },
    '12-25': { n: '圣诞节', l: '它捡到一枚别人掉的铃铛，戴了一路。' },
    '12-31': { n: '跨年夜', l: '快十二点了，街上还有人没回家。' },
  };

  // 农历节日按年硬编码（2026—2027 核对过，之后每年补一行即可，表外年份不触发）
  var FEST_LUNAR = {
    '2026-01-26': { n: '腊八', l: '喝了半碗腊八粥，甜得眯起眼。' },
    '2026-02-17': { n: '春节', l: '鞭炮声把它吓得钻进了背包。' },
    '2026-03-03': { n: '元宵节', l: '灯会上有一盏灯是猫的形状。' },
    '2026-06-19': { n: '端午节', l: '闻了一路粽子香，还被人塞了一个。' },
    '2026-08-19': { n: '七夕', l: '桥上看星星的人比星星还多。' },
    '2026-09-25': { n: '中秋节', l: '月亮圆得像一块饼，它盯了很久。' },
    '2026-10-18': { n: '重阳节', l: '跟着老人爬了一段山，走得比谁都慢。' },
    '2027-02-06': { n: '春节', l: '鞭炮声把它吓得钻进了背包。' },
    '2027-02-20': { n: '元宵节', l: '灯会上有一盏灯是猫的形状。' },
    '2027-06-09': { n: '端午节', l: '闻了一路粽子香，还被人塞了一个。' },
    '2027-08-08': { n: '七夕', l: '桥上看星星的人比星星还多。' },
    '2027-09-15': { n: '中秋节', l: '月亮圆得像一块饼，它盯了很久。' },
  };

  // 二十四节气（公历基本固定，按前后一天容错匹配）
  var SOLAR_TERMS = [
    { md: '01-05', n: '小寒', l: '冷得把尾巴卷成了一圈。' },
    { md: '01-20', n: '大寒', l: '哈出来的气在眼前散成一团白。' },
    { md: '02-04', n: '立春', l: '路边的枝头刚冒了一点点绿。' },
    { md: '02-19', n: '雨水', l: '雨丝很细，落在毛上像撒了层碎糖。' },
    { md: '03-05', n: '惊蛰', l: '土里好像有东西在动，它盯了很久。' },
    { md: '03-20', n: '春分', l: '白天和夜晚正好一样长。' },
    { md: '04-05', n: '清明', l: '柳条垂下来，风一吹就荡。' },
    { md: '04-20', n: '谷雨', l: '雨下得勤，石阶上的苔藓发亮。' },
    { md: '05-05', n: '立夏', l: '蝉还没开始叫，天已经闷了。' },
    { md: '05-21', n: '小满', l: '麦子刚灌浆，风里有点甜味。' },
    { md: '06-05', n: '芒种', l: '田里的人弯腰弯了一整天。' },
    { md: '06-21', n: '夏至', l: '白天长得像不会结束。' },
    { md: '07-07', n: '小暑', l: '树荫底下比屋里凉快。' },
    { md: '07-23', n: '大暑', l: '石头烫得它不敢久站。' },
    { md: '08-07', n: '立秋', l: '风里忽然有了一丝凉。' },
    { md: '08-23', n: '处暑', l: '傍晚终于不用再贴着墙根走。' },
    { md: '09-08', n: '白露', l: '清早的草叶上挂着水珠。' },
    { md: '09-23', n: '秋分', l: '昼夜一般长，天蓝得很干净。' },
    { md: '10-08', n: '寒露', l: '露水凉，它把爪子收进了毛里。' },
    { md: '10-23', n: '霜降', l: '清早的地上结了一层白。' },
    { md: '11-07', n: '立冬', l: '街上的人都换上了厚外套。' },
    { md: '11-22', n: '小雪', l: '雪粒子打在伞面上沙沙响。' },
    { md: '12-07', n: '大雪', l: '雪落地没声，路却白了。' },
    { md: '12-22', n: '冬至', l: '这天白天最短，它早点回去了。' },
  ];

  // ---------------- 1.8.0 天气 ----------------
  // 八种天气，只按「月份 × 纬度带」掷，不联网、不逐城建表
  var WEATHER = {
    sun: { zh: '晴', en: 'Sunny', icon: '☀', tone: 'warm' },
    cloud: { zh: '多云', en: 'Cloudy', icon: '☁', tone: 'plain' },
    drizzle: { zh: '小雨', en: 'Drizzle', icon: '☂', tone: 'wet' },
    rain: { zh: '大雨', en: 'Rain', icon: '☔', tone: 'wet' },
    fog: { zh: '雾', en: 'Fog', icon: '≋', tone: 'dim' },
    snow: { zh: '雪', en: 'Snow', icon: '❄', tone: 'cold' },
    wind: { zh: '大风', en: 'Windy', icon: '🌬', tone: 'cold' },
    muggy: { zh: '闷热', en: 'Muggy', icon: '☀', tone: 'hot' },
  };
  var WX_KEYS = ['sun', 'cloud', 'drizzle', 'rain', 'fog', 'snow', 'wind', 'muggy'];

  // 纬度带：n 北方 / m 中部 / s 南方 / h 高原
  var BELT = {
    beijing: 'n', tianjin: 'n', shijiazhuang: 'n', taiyuan: 'm', hohhot: 'n',
    shenyang: 'n', changchun: 'n', harbin: 'n', dalian: 'n', qingdao: 'n', jinan: 'n',
    zhengzhou: 'm', xian: 'm', lanzhou: 'm', xining: 'h', yinchuan: 'm', urumqi: 'n',
    shanghai: 'm', nanjing: 'm', hangzhou: 'm', hefei: 'm', wuhan: 'm', suzhou: 'm',
    changsha: 'm', nanchang: 'm', fuzhou: 's', xiamen: 's',
    guangzhou: 's', shenzhen: 's', nanning: 's', haikou: 's', sanya: 's',
    chongqing: 'm', chengdu: 'm', guiyang: 'm', kunming: 'm', lhasa: 'h',
    hongkong: 's', macau: 's', taipei: 's',
  };

  function beltOf(id) {
    return BELT[id] || 'm';
  }

  // 按月给八种天气配权重；雪和闷热是季节变量，其余四季都有
  function wxWeights(belt, m) {
    var SNOW_N = [12, 11, 9, 5, 1, 0, 0, 0, 0, 2, 7, 11];
    var SNOW_H = [10, 9, 7, 3, 1, 0, 0, 0, 1, 3, 7, 10];
    var SNOW_M = [5, 4, 3, 1, 0, 0, 0, 0, 0, 0, 2, 4];
    var snow, muggy;
    if (belt === 'n') {
      snow = SNOW_N[m - 1];
      muggy = m >= 7 && m <= 8 ? 5 : 0;
    } else if (belt === 'h') {
      snow = SNOW_H[m - 1];
      muggy = 0;
    } else if (belt === 'm') {
      snow = SNOW_M[m - 1];
      muggy = m >= 7 && m <= 8 ? 9 : 0;
    } else {
      snow = 0;
      muggy = m >= 6 && m <= 9 ? 12 : 0;
    }
    var fog = m === 11 || m === 12 || m === 1 ? 6 : 3;
    return { sun: 30, cloud: 21, drizzle: 10, rain: 8, fog: fog, snow: snow, wind: 6, muggy: muggy };
  }

  function pickWeather(destId, ts) {
    var m = new Date(ts || Date.now()).getMonth() + 1;
    var w = wxWeights(beltOf(destId), m);
    var total = 0;
    var i;
    for (i = 0; i < WX_KEYS.length; i++) total += w[WX_KEYS[i]] || 0;
    var roll = Math.random() * total;
    for (i = 0; i < WX_KEYS.length; i++) {
      roll -= w[WX_KEYS[i]] || 0;
      if (roll <= 0) return WX_KEYS[i];
    }
    return 'sun';
  }

  function wxOf(card) {
    if (card && card.wx && WEATHER[card.wx]) return card.wx;
    if (card && card.w === 'rain') return 'rain';
    return '';
  }

  function wxLabel(k) {
    var w = WEATHER[k];
    if (!w) return '';
    return state.lang === 'zh' ? w.zh : w.en;
  }

  function isWet(k) {
    return k === 'rain' || k === 'drizzle';
  }

  function dayNum(d) {
    return Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86400000);
  }

  // ---------------- 1.8.0 精神与心情 ----------------
  // 精神 0–100：每天自然回一点，出门按远近扣；心情 0–4 五档
  var MOODS = [
    { zh: '蔫', en: 'droopy', face: '😔' },
    { zh: '一般', en: 'so-so', face: '😐' },
    { zh: '还不错', en: 'fine', face: '🙂' },
    { zh: '挺高兴', en: 'happy', face: '😊' },
    { zh: '乐开花', en: 'overjoyed', face: '😸' },
  ];

  function moodLabel() {
    var m = MOODS[Math.max(0, Math.min(4, store.cat.mood || 0))];
    return state.lang === 'zh' ? m.zh : m.en;
  }

  function moodFace() {
    var m = MOODS[Math.max(0, Math.min(4, store.cat.mood || 0))];
    return m.face;
  }

  function setMood(delta) {
    var v = (Number(store.cat.mood) || 0) + (Number(delta) || 0);
    store.cat.mood = Math.max(0, Math.min(4, v));
    return store.cat.mood;
  }

  // 跨天补精神：每天 +30，最多回到 100，不做打卡
  function tickCatDay() {
    var today = todayIso();
    var last = store.cat.day || '';
    if (!last) {
      store.cat.day = today;
      return false;
    }
    if (last === today) return false;
    var d0 = new Date(last + 'T00:00:00');
    var d1 = new Date(today + 'T00:00:00');
    var days = Math.max(1, Math.round((d1 - d0) / 86400000));
    store.cat.energy = Math.max(0, Math.min(100, (Number(store.cat.energy) || 0) + 30 * days));
    store.cat.day = today;
    return true;
  }

  function energyOf() {
    return Math.max(0, Math.min(100, Number(store.cat.energy) || 0));
  }

  // 今天的节日 / 节气，命中返回 {n: 名字, l: 私房话}
  function festivalToday() {
    var d = new Date();
    var iso = todayIso();
    if (FEST_LUNAR[iso]) return FEST_LUNAR[iso];
    var md = pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    if (FEST_FIXED[md]) return FEST_FIXED[md];
    var base = dayNum(new Date(d.getFullYear(), 0, 1));
    for (var i = 0; i < SOLAR_TERMS.length; i++) {
      var parts = SOLAR_TERMS[i].md.split('-');
      var term = dayNum(new Date(d.getFullYear(), Number(parts[0]) - 1, Number(parts[1])));
      if (Math.abs(dayNum(d) - term) <= 1 && term >= base - 1) return SOLAR_TERMS[i];
    }
    return null;
  }

  function eggOf(key) {
    if (!key) return null;
    for (var i = 0; i < EGGS.length; i++) if (EGGS[i].k === key) return EGGS[i];
    return null;
  }

  // 同伴成长：累计同行 3 次算「老朋友」
  function palLabel(name) {
    if (!name) return '';
    var n = Number(store.palCount && store.palCount[name]) || 0;
    return n >= 3 ? name + '·' + t().oldPal : name;
  }

  function clipText(s, n) {
    s = String(s == null ? '' : s);
    return s.length <= n ? s : s.slice(0, n - 1) + '…';
  }

  // 行李会改变哪类事更容易撞上（2.0.0：伞改成雨天兜底，不再把淋雨事件往身上拉）
  function eggWeight(egg, lug) {
    var w = egg.w;
    if (lug === 'umbrella' && egg.k === 'nap') w *= 2;
    if (lug === 'camera' && (egg.k === 'photo' || egg.k === 'grandma' || egg.k === 'busker')) w *= 2.2;
    if (lug === 'coins' && (egg.k === 'oldcard' || egg.k === 'busker' || egg.k === 'stray' || egg.k === 'kid')) w *= 2;
    return w;
  }

  function pickEgg(lug) {
    var skip = lug === 'camera' ? 0.28 : 0.42;
    if (Math.random() < skip) return null; // 剩下这部分旅程什么特别的事都没发生
    var total = 0;
    var i;
    for (i = 0; i < EGGS.length; i++) total += eggWeight(EGGS[i], lug);
    var roll = Math.random() * total;
    for (i = 0; i < EGGS.length; i++) {
      roll -= eggWeight(EGGS[i], lug);
      if (roll <= 0) return EGGS[i];
    }
    return EGGS[0];
  }

  function pickTrinket() {
    var total = 0;
    var i;
    for (i = 0; i < TRINKETS.length; i++) total += TRINKETS[i].w;
    var roll = Math.random() * total;
    for (i = 0; i < TRINKETS.length; i++) {
      roll -= TRINKETS[i].w;
      if (roll <= 0) return TRINKETS[i].n;
    }
    return TRINKETS[0].n;
  }

  // ---------------- 1.6.0 出门准备：行李 / 见面礼 ----------------

  function lugByKey(k) {
    for (var i = 0; i < LUGGAGE.length; i++) if (LUGGAGE[i].k === k) return LUGGAGE[i];
    return null;
  }

  // 可当见面礼的东西：特产与小物合并按数量排
  function giftCandidates() {
    var out = [];
    Object.keys(store.bag).forEach(function (n) {
      var c = Number(store.bag[n]) || 0;
      if (c > 0) out.push({ n: n, kind: 'bag', c: c });
    });
    Object.keys(store.trinkets).forEach(function (n) {
      var c = Number(store.trinkets[n]) || 0;
      if (c > 0) out.push({ n: n, kind: 'trinket', c: c });
    });
    out.sort(function (a, b) {
      return b.c - a.c;
    });
    return out;
  }

  function resolveGift() {
    if (store.giftSel === '') return '';
    var list = giftCandidates();
    if (!list.length) return '';
    if (store.giftSel && store.giftSel !== 'auto') {
      for (var i = 0; i < list.length; i++) if (list[i].n === store.giftSel) return store.giftSel;
    }
    return list[0].n;
  }

  function takeGift(name) {
    if (!name) return false;
    if (Number(store.bag[name]) > 0) {
      store.bag[name] = Number(store.bag[name]) - 1;
      if (store.bag[name] <= 0) delete store.bag[name];
      return true;
    }
    if (Number(store.trinkets[name]) > 0) {
      store.trinkets[name] = Number(store.trinkets[name]) - 1;
      if (store.trinkets[name] <= 0) delete store.trinkets[name];
      return true;
    }
    return false;
  }

  // ---------------- 1.9.0 便当组装 ----------------

  function tagOf(name) {
    return SNACK_TAG[name] || 'savory';
  }

  function tagName(tg) {
    var m = state.lang === 'en' ? TAG_NAME.en : TAG_NAME.zh;
    return m[tg] || tg;
  }

  function tagsLabel(tags) {
    var seen = {};
    var parts = [];
    for (var i = 0; i < tags.length; i++) {
      var tg = tags[i];
      if (!seen[tg]) {
        seen[tg] = 1;
        parts.push(tagName(tg) + '×' + countIn(tags, tg));
      }
    }
    return parts.join(' ');
  }

  function countIn(arr, v) {
    var n = 0;
    for (var i = 0; i < arr.length; i++) if (arr[i] === v) n++;
    return n;
  }

  function bentoPicks() {
    var arr = Array.isArray(store.bentoPick) ? store.bentoPick : [];
    var out = [];
    for (var i = 0; i < arr.length && out.length < 3; i++) {
      if (typeof arr[i] === 'string' && Number(store.bag[arr[i]]) > 0) out.push(arr[i]);
    }
    return out;
  }

  // 便当叫什么：件数决定大分类，三件同口味给专属名
  function bentoRecipeOfTags(tags) {
    var n = tags.length;
    if (!n) return 'empty';
    if (n === 1) return 'one';
    if (n === 2) return 'two';
    var t0 = tags[0];
    for (var i = 1; i < tags.length; i++) {
      if (tags[i] !== t0) return 'mix';
    }
    return t0;
  }

  function bentoRecipeOf(pick) {
    return bentoRecipeOfTags(pick.map(tagOf));
  }

  function recipeByKey(k) {
    for (var i = 0; i < RECIPES.length; i++) {
      if (RECIPES[i].k === k) return RECIPES[i];
    }
    return RECIPES[0];
  }

  // 把这一盒的口味折成实际加成
  function bentoSumTags(tags) {
    var s = { rare: 0, pal: 0, trinket: 0, energy: 0, mood: 0, dry: 0, tags: {} };
    for (var i = 0; i < tags.length; i++) {
      var tg = tags[i];
      var eff = TAG_EFFECT[tg] || {};
      s.tags[tg] = (s.tags[tg] || 0) + 1;
      s.rare += Number(eff.up) || 0;
      s.pal += Number(eff.pal) || 0;
      s.trinket += Number(eff.trinket) || 0;
      s.energy += Number(eff.energy) || 0;
      s.mood += Number(eff.mood) || 0;
      if (eff.dry) s.dry = 1;
    }
    return s;
  }

  function bentoSum(pick) {
    return bentoSumTags(pick.map(tagOf));
  }

  function noteRecipe(k) {
    if (!store.recipes) store.recipes = {};
    var r = store.recipes[k];
    if (!r) {
      store.recipes[k] = { n: 1, first: Date.now() };
      return true;
    }
    store.recipes[k] = { n: (Number(r.n) || 0) + 1, first: Number(r.first) || Date.now() };
    return false;
  }

  function bentoAdd(name) {
    var pick = bentoPicks();
    if (pick.length >= 3) {
      showToast(t().bentoFull);
      return false;
    }
    if (Number(store.bag[name]) <= 0) return false;
    // 已经装进去的份数不能超过背包里的数量
    var used = 0;
    for (var i = 0; i < pick.length; i++) if (pick[i] === name) used++;
    if (used >= Number(store.bag[name])) {
      showToast(t().bentoShort);
      return false;
    }
    pick.push(name);
    store.bentoPick = pick;
    sfx.tick();
    persist();
    renderPrep();
    return true;
  }

  function bentoRemove(name) {
    var pick = bentoPicks();
    var idx = pick.lastIndexOf(name);
    if (idx < 0) return false;
    pick.splice(idx, 1);
    store.bentoPick = pick;
    sfx.tick();
    persist();
    renderPrep();
    return true;
  }

  function bentoClear() {
    store.bentoPick = [];
    sfx.tick();
    persist();
    renderPrep();
  }

  // 上次那份：把上次出门带的食材重新找回来
  function bentoLast() {
    var last = Array.isArray(store.bentoLast) ? store.bentoLast : [];
    var pick = [];
    var stock = {};
    Object.keys(store.bag).forEach(function (k) {
      stock[k] = Number(store.bag[k]) || 0;
    });
    for (var i = 0; i < last.length && pick.length < 3; i++) {
      var n = last[i];
      if ((stock[n] || 0) > 0) {
        pick.push(n);
        stock[n] -= 1;
      }
    }
    if (!pick.length) {
      showToast(t().bentoNoLast);
      return false;
    }
    store.bentoPick = pick;
    sfx.tick();
    persist();
    renderPrep();
    return true;
  }

  // 随便配：先凑三件不同口味（收益最全），不够再按存量补齐
  // 随机：件数、种类都随手抓，别让人纠结
  function bentoRandomPick() {
    var pool = [];
    Object.keys(store.bag).forEach(function (k) {
      var n = Number(store.bag[k]) || 0;
      for (var i = 0; i < n && i < 3; i++) pool.push(k);
    });
    if (!pool.length) return [];
    var want = 1 + Math.floor(Math.random() * 3);
    if (want > pool.length) want = pool.length;
    var pick = [];
    while (pick.length < want && pool.length) {
      var idx = Math.floor(Math.random() * pool.length);
      pick.push(pool[idx]);
      pool.splice(idx, 1);
    }
    return pick;
  }

  function bentoRandom() {
    var pick = bentoRandomPick();
    if (!pick.length) {
      showToast(t().bentoNoFood);
      return false;
    }
    store.bentoPick = pick;
    sfx.tick();
    persist();
    renderPrep();
    return true;
  }

  function bentoEffectsText(s, n) {
    var parts = [];
    if (!n) return t().bentoEmptyTip;
    if (s.rare) parts.push(fmt(t().effRare, { n: s.rare }));
    if (s.pal) parts.push(fmt(t().effPal, { n: Math.round(s.pal * 100) }));
    if (s.trinket) parts.push(fmt(t().effTrinket, { n: Math.round(s.trinket * 100) }));
    if (s.energy) parts.push(fmt(t().effEnergy, { n: s.energy }));
    if (s.mood) parts.push(t().effMood);
    if (s.dry) parts.push(t().effDry);
    return parts.join(' · ');
  }

  // 保底：连续 5 张普通后必出少见；连续 3 张少见后抬到稀有
  function applyPity(key) {
    var p = store.pity || {};
    if (key === 'common' && (Number(p.c) || 0) >= 4) key = 'rare';
    if ((key === 'common' || key === 'rare') && (Number(p.r) || 0) >= 3) key = 'epic';
    return key;
  }

  function notePity(key) {
    if (!store.pity) store.pity = { c: 0, r: 0 };
    if (key === 'common') {
      store.pity.c = (Number(store.pity.c) || 0) + 1;
      store.pity.r = 0;
    } else {
      store.pity.c = 0;
      store.pity.r = key === 'rare' ? (Number(store.pity.r) || 0) + 1 : 0;
    }
  }

  // ---------------- 1.6.0 途中来信 ----------------

  // 1.8.0：排一张不定时来信表（条数、时刻都随机，偶尔连发两条）
  function planLetters(trip) {
    if (!trip) return;
    var total = Math.max(60000, (Number(trip.returnAt) || Date.now() + 3600000) - (Number(trip.departAt) || Date.now()));
    var r = Math.random();
    var count = r < 0.05 ? 0 : r < 0.3 ? 1 : r < 0.6 ? 2 : r < 0.85 ? 3 : r < 0.96 ? 4 : 5;
    var plan = [];
    var gapMs = Math.max(LETTER_MIN_GAP_MIN * 60000, total * 0.14);
    var t0 = (Number(trip.departAt) || Date.now()) + total * 0.12;
    var mid = ['happen', 'happen', 'boast', 'miss', 'photo', 'homesick', 'help', 'weather'];
    var last = t0;
    for (var i = 0; i < count; i++) {
      var at = t0 + Math.random() * Math.max(0, total * 0.74 - gapMs * i);
      at = Math.max(at, last + gapMs);
      if (at > (Number(trip.returnAt) || Date.now()) - total * 0.08) break;
      var kind = i === 0 ? 'safe' : mid[Math.floor(Math.random() * mid.length)];
      plan.push({ at: at, k: kind, done: 0 });
      last = at;
      // 12% 概率刚说完又补一句
      if (Math.random() < 0.12 && i < count - 1) {
        plan.push({ at: at + 70000, k: 'happen', done: 0, twin: 1 });
        last = at + 70000;
      }
    }
    // 回程预告：80% 会发，永远排在最后
    if (total >= 40 * 60000 && Math.random() < 0.8) {
      plan.push({ at: (Number(trip.returnAt) || Date.now()) - total * 0.07, k: 'back', done: 0 });
    }
    plan.sort(function (a, b) {
      return a.at - b.at;
    });
    trip.plan = plan;
  }

  function letterText(kind, dest) {
    var fest = festivalToday();
    if (fest && Math.random() < 0.45) return '今天是' + fest.n + '，' + fest.l;
    if (kind === 'weather') {
      var wx = store.trip ? store.trip.weather : '';
      var byWx = {
        snow: ['下雪了，落在毛上不化，我抖了三次。', '雪把路盖平了，我照着人家的脚印走。'],
        fog: ['雾很大，前面十步就看不清了。', '雾里路灯像泡开的蛋黄。'],
        rain: ['下雨了，我躲在人家的门檐底下，半点没淋着。', '雨大到看不清路牌，我在便利店门口等了半小时。'],
        drizzle: ['飘小雨，毛上一层水汽，我抖了抖继续走。'],
        wind: ['风把我吹得斜着走，尾巴一直贴着地。', '风把一片纸吹到了我脸上，吓了一跳。'],
        muggy: ['热得直伸舌头，找了棵树底下趴着。'],
        sun: ['太阳晒得石阶发烫，我换了个更靠里的位置。'],
      };
      var pool0 = byWx[wx] || LETTER_POOL.weather;
      return pool0[Math.floor(Math.random() * pool0.length)];
    }
    if (kind === 'photo') {
      var bits = ['随手拍了一张，糊了。', '这张应该还行，回去给你看。', '按快门的时候它动了一下。', '拍了一面墙，因为光很好看。'];
      return bits[Math.floor(Math.random() * bits.length)];
    }
    var pool = LETTER_POOL[kind] || LETTER_POOL.happen;
    var s = pool[Math.floor(Math.random() * pool.length)];
    return fmt(s, { d: dest ? dest.zh : '前面的城' });
  }

  function sendLetter(kind) {
    if (!store.trip) return null;
    var dest = destById(store.trip.dest);
    var txt = letterText(kind, dest);
    var now = Date.now();
    var item = {
      id: 'l' + now + Math.floor(Math.random() * 1000),
      ts: now,
      d: store.trip.dest,
      k: kind,
      txt: txt,
      rep: '',
    };
    // 1.8.0：求助信有时限，过了它自己解决
    if (kind === 'help') item.deadline = now + LETTER_HELP_WAIT_MIN * 60000;
    store.letters.push(item);
    if (store.letters.length > 40) store.letters = store.letters.slice(store.letters.length - 40);
    persist();
    var h = new Date().getHours();
    var quiet = h >= 0 && h < 7; // 半夜不吵，只在窗口里躺着
    if (!quiet) {
      var said = bridge.say({
        title: (state.lang === 'zh' ? '它发来一条 · ' : 'From your cat · ') + t().letterOnRoad,
        sub: txt,
        icon: kind === 'help' ? '🆘' : '💬',
        accent: kind === 'help' ? 'rose' : 'amber',
        ttlMs: 9000,
      });
      if (!said && state.letterNotify) petRemind(t().letterOnRoad + '：' + txt);
      sfx.tick();
    }
    if (state.tab === 'inbox' && state.inboxTab === 'letters') renderInbox();
    else renderLetterStrip();
    return item;
  }

  function letterTick() {
    if (!store.trip) return;
    if (!store.trip.plan || !store.trip.plan.length) planLetters(store.trip);
    var now = Date.now();
    var total = Math.max(1, (Number(store.trip.returnAt) || now) - (Number(store.trip.departAt) || now));
    for (var i = 0; i < store.trip.plan.length; i++) {
      var it = store.trip.plan[i];
      if (it.done) continue;
      // 老存档里是进度比例，新排的是绝对时间戳
      var due = typeof it.at === 'number' ? it.at : (Number(store.trip.departAt) || now) + total * (Number(it.p) || 0);
      if (now < due) continue;
      it.done = 1;
      sendLetter(it.k);
    }
  }

  // 求助信没人回：它自己想办法，精神掉一点，心情掉一档
  function checkHelpTimeout() {
    var now = Date.now();
    var fired = false;
    for (var i = 0; i < store.letters.length; i++) {
      var le = store.letters[i];
      if (le.k !== 'help' || le.rep || le.missed || !le.deadline) continue;
      if (now < le.deadline) continue;
      le.missed = 1;
      fired = true;
    }
    if (!fired) return;
    store.cat.energy = Math.max(0, store.cat.energy - 6);
    setMood(-1);
    if (store.trip) {
      var item = sendLetter('help2');
      if (item) item.missed = 1;
    }
    persist();
    if (state.tab === 'inbox' && state.inboxTab === 'letters') renderInbox();
  }

  // 回一句之后的短标与效果说明，让用户知道点它有什么用
  function repShort(k) {
    if (k === 'hurry') return t().effHurryShort;
    if (k === 'enjoy') return t().effEnjoyShort;
    return t().effTreatShort;
  }

  function replyEffect(k) {
    if (k === 'hurry') {
      if (!store.trip || !store.trip.returnAt || store.trip.returnAt <= Date.now()) return t().effHurryShort;
      var left = Math.max(1, Math.round(tripRemainMs() / 60000));
      return fmt(t().effHurry, { min: left });
    }
    if (k === 'enjoy') return t().effEnjoy;
    if (k === 'aid') return t().effAid;
    if (k === 'self') return t().effSelf;
    return t().effTreat;
  }

  function replyLetter(id, k) {
    var item = null;
    for (var i = 0; i < store.letters.length; i++) if (store.letters[i].id === id) item = store.letters[i];
    if (!item || item.rep) return;
    item.rep = k;
    var rep = null;
    for (var j = 0; j < LETTER_REPLIES.length; j++) if (LETTER_REPLIES[j].k === k) rep = LETTER_REPLIES[j];
    for (var j2 = 0; j2 < LETTER_REPLIES_HELP.length; j2++) {
      if (LETTER_REPLIES_HELP[j2].k === k) rep = LETTER_REPLIES_HELP[j2];
    }
    if (store.trip) {
      if (k === 'hurry') {
        var cut = Math.round(tripRemainMs() * 0.1);
        store.trip.returnAt = Math.max(Date.now() + 30000, store.trip.returnAt - Math.max(30000, cut));
        store.trip.hurried = 1;
      } else if (k === 'enjoy') {
        store.trip.rareBonus = (Number(store.trip.rareBonus) || 0) + 6;
      } else if (k === 'treat') {
        store.trip.treat = 1;
      } else if (k === 'aid') {
        // 帮它一把：这趟顺一些，它心情也回来一点
        store.trip.rareBonus = (Number(store.trip.rareBonus) || 0) + 4;
        setMood(1);
        item.helped = 1;
      } else if (k === 'self') {
        setMood(-1);
        item.selfReliant = 1;
      }
    }
    sfx.tick();
    hostAct('happy', 1200, '');
    persist();
    if (rep) showToast(rep.line + ' · ' + replyEffect(k));
    updateDock(true);
    renderLetterStrip();
    if (state.tab === 'inbox' && state.inboxTab === 'letters') renderInbox();
  }

  function slotNow() {
    var h = new Date().getHours();
    if (h < 5) return 'late';
    if (h < 8) return 'dawn';
    if (h < 11) return 'morning';
    if (h < 14) return 'noon';
    if (h < 17) return 'afternoon';
    if (h < 20) return 'dusk';
    return 'night';
  }

  var DURATION_STEPS = [30, 40, 50, 60, 70, 80, 90]; // 分钟，10 分钟一档
  var KEYS_PER_TILE = 500; // 500 字符 = 10 分钟一档，3000 字符 = 1 小时
  var TILE_MINUTES = 10;
  var MAX_TILES = 10; // 1.2.0：能量格固定 10 格，不再随剩余时长伸缩
  var MAX_BOOST_PCT = 8;
  var MAX_CARDS = 200;
  var BENTO_CAP = 3;

  // ---------------- 1.9.0 便当组装与菜谱 ----------------
  // 背包里的特产按口味分五类，一件算一份食材，最多三件装一盒
  var SNACK_TAG = {
    糖葫芦: 'sweet',
    麻花: 'salt',
    缸炉烧饼: 'salt',
    老陈醋: 'light',
    奶茶: 'sweet',
    不老林糖: 'sweet',
    冻梨: 'light',
    红肠: 'salt',
    梨膏糖: 'sweet',
    盐水鸭: 'salt',
    龙井: 'light',
    烘糕: 'sweet',
    茉莉花茶: 'light',
    米粉: 'savory',
    甜沫: 'salt',
    烩面: 'savory',
    热干面: 'savory',
    臭豆腐: 'savory',
    早茶点心: 'savory',
    老友粉: 'spicy',
    清补凉: 'sweet',
    火锅底料: 'spicy',
    盖碗茶: 'light',
    丝娃娃: 'spicy',
    鲜花饼: 'sweet',
    甜茶: 'sweet',
    牛肉面: 'savory',
    肉夹馍: 'salt',
    牦牛酸奶: 'light',
    枸杞: 'light',
    葡萄干: 'sweet',
    一盒蛋挞: 'sweet',
    一盒杏仁饼: 'sweet',
    一盒凤梨酥: 'sweet',
  };

  var TAGS = ['sweet', 'salt', 'spicy', 'savory', 'light'];

  var TAG_ICON = { sweet: '🍬', salt: '🧂', spicy: '🌶️', savory: '🍜', light: '🍵' };
  var TAG_NAME = {
    zh: { sweet: '甜', salt: '咸', spicy: '辣', savory: '鲜', light: '清' },
    en: { sweet: 'sweet', salt: 'salt', spicy: 'spicy', savory: 'savory', light: 'light' },
  };

  // 口味效果：甜回精神、咸抬档位、辣多捡小物、鲜更容易遇友、清解湿气
  var TAG_EFFECT = {
    sweet: { energy: 4, mood: 1 },
    salt: { up: 4 },
    spicy: { trinket: 0.12 },
    savory: { pal: 0.05 },
    light: { energy: 6, dry: 1 },
  };

  // 便当档位：0 件（空盒）到 3 件
  var BENTO_WEIGHT = [
    { common: 55, rare: 30, epic: 12, legend: 3 },
    { common: 45, rare: 33, epic: 17, legend: 5 },
    { common: 37, rare: 34, epic: 21, legend: 8 },
    { common: 28, rare: 35, epic: 26, legend: 11 },
  ];

  // 菜谱：第一次做出这个名字就记进菜谱册
  var RECIPES = [
    { k: 'empty', zh: '空便当盒', en: 'Empty box', how: 'howN0' },
    { k: 'one', zh: '随手便当', en: 'Quick bento', how: 'howN1' },
    { k: 'two', zh: '双拼便当', en: 'Two-way bento', how: 'howN2' },
    { k: 'mix', zh: '三味便当', en: 'Mixed bento', how: 'howMix' },
    { k: 'sweet', zh: '糖分补给便当', en: 'Sugar-rush bento', how: 'howSweet' },
    { k: 'salt', zh: '扎实干粮便当', en: 'Hearty ration bento', how: 'howSalt' },
    { k: 'spicy', zh: '冒火便当', en: 'Fire bento', how: 'howSpicy' },
    { k: 'savory', zh: '鲜掉眉毛便当', en: 'Umami bento', how: 'howSavory' },
    { k: 'light', zh: '清口便当', en: 'Light bento', how: 'howLight' },
  ];

  var TEXT = {
    zh: {
      title: '猫猫旅行记',
      sub: '放它出去走一趟，它会把明信片寄回来',
      home: '在家',
      away: '旅途中',
      go: '送它出门',
      goBento: '带便当出门',
      boost: '按住加速',
      boostShort: '能量不够，再打几个字',
      boostDone: '顺风了',
      streak: '顺风',
      tabInbox: '信箱',
      tabAlbum: '相册',
      tabBag: '背包',
      bagGift: '特产',
      bagPal: '路上认识的朋友',
      statTrips: '出门次数',
      statCards: '明信片',
      statPlaces: '走过的城市',
      emptyMail: '还没有明信片，先送它出门走一趟吧',
      emptyBag: '背包还是空的',
      saved: '明信片已保存',
      copied: '已复制到剪贴板',
      fail: '保存失败，请重试',
      exportNewest: '导出最新一张',
      saveThis: '保存这张明信片',
      copyThis: '复制到剪贴板',
      dateLbl: '寄出于',
      giftLbl: '特产',
      palLbl: '同伴',
      eggLbl: '路上',
      trinketLbl: '小物',
      blockTrinket: '路上捡的小东西',
      none: '—',
      locked: '还没去过',
      lockedEntry: '??',
      unknown: '???',
      clue: '往{dir} · 约 {km} 公里',
      energy: '打字能量',
      energyCan: '可加速 {n} 档 · 约 {m} 分钟',
      energyNone: '可加速 0 档 · 额度已用完',
      energyHint: '今日 {keys} 字 · 已用 {used}',
      energyRule: '500 字 = 10 分钟',
      themeToNight: '切到夜间',
      themeToDay: '切到白天',
      inboxSub: '按时间倒序',
      albumSub: '已收 {a}/{b} 城 · 满堂彩 {c} 座',
      wallFilterAll: '全部',
      wallFilterGot: '只看已去',
      wallFilterTodo: '只看未去',
      wallRegion: '{a}/{b} 城',
      wallStars: '最高 {n} 星',
      wallSum: '走过 {a}/{b} 城 · 满堂彩 {c} 座 · 本月 {m} 趟',
      wallEmpty: '这一栏还没有明信片',
      monthBtn: '本月战报',
      monthEmpty: '这个月还没出门，先送它走一趟吧',
      monthSaved: '战报已保存',
      monthTitle: '本月旅行战报',
      monthTrips: '趟',
      monthCities: '座城',
      monthKm: '公里',
      monthCards: '张明信片',
      monthRare: '最少见的一张',
      monthPal: '路上认识的朋友',
      monthGift: '带回的特产',
      monthTop: '去得最多',
      monthFoot: 'KuroCat · 猫猫旅行记',
      palOld: '老朋友',
      palTrips: '同行 {n} 次',
      oldPalLine: '和{name}已经是老朋友了，一路上它走在前头。',
      detailPalOld: '{name}（老朋友 · 同行 {n} 次）',
      hintMonth: '把本月出门的次数、走过的城市和里程画成一张图片',
      hintWallAll: '显示全部 34 座城',
      hintWallGot: '只看已经收到过明信片的城市',
      hintWallTodo: '只看还没去过的城市',
      bagSub: '这一册的收成',
      guideTitle: '还没有明信片，先送它出门走一趟',
      guide1k: '送它出门',
      guide1v: '目的地保密，只留一个方向线索',
      guide2k: '照常打字',
      guide2v: '500 字换 10 分钟，按住就能催它回家',
      guide3k: '拆信',
      guide3v: '每张明信片解锁该城一条词条，收齐四档盖满堂彩',
      guideGo: '送它出门',
      blockBook: '这一册',
      blockRar: '收藏进度',
      blockTrail: '最近的足迹',
      trailEmpty: '还没有足迹',
      citiesDone: '{a}/{b} 城',
      fullHouses: '满堂彩 {n} 座',
      bentoSent: '带上了便当，路上说不定能遇上好风景',
      goSent: '它背上小包出门了，目的地保密',
      gotCard: '寄回一张明信片',
      note: '100% 本地离线 · 只读汇总次数 · 不记录你打了什么字',
      cityCount: '已收 {n} 张',
      fullHall: '满堂彩 {a}/4',
      fullDone: '满堂彩 · 四档集齐',
      entryIntro: '简介',
      entrySight: '景点',
      entryFood: '美食',
      entryHeritage: '非遗',
      cardsThis: '这一城的明信片',
      dup: '第 {n} 张',
      bubbleTitle: '猫猫回来了',
      bubbleSub: '从{city}寄来一张{tier}明信片 · 今天第{n}张',
      bubbleAction: '拆信',
      sound: '音效',
      bubbleToggle: '猫头顶气泡',
      dockToggle: '猫旁小条',
      energyUnit: '字符',
      oldPal: '老朋友',
      regularTag: '熟客',
      festTag: '节日',
      palUp: '{name} 同行第三次，成了老朋友',
      palUpSub: '第三次一起走过{city} · 今天第{n}张',
      prepLug: '行李',
      prepNoLug: '不带',
      prepGift: '见面礼',
      prepGiftEmpty: '背包里还没有能带的',
      prepAuto: '自动',
      prepAutoTip: '自动挑数量最多的一件带上',
      prepGiftTip: '点一下带上，再点一下换回自动',
      prepNoGift: '空手',
      letterToggle: '来信提醒',
      letterNotifyOn: '来信提醒已开，旅途中它发消息会弹系统通知',
      subCards: '明信片',
      subLetters: '途中来信',
      lettersSub: '它一路上说的话',
      letterOnRoad: '路上',
      letterAsk: '回它一句（会改变这趟的走向）',
      effHurry: '它加快了脚步，剩下的路缩掉一成，约 {min} 分钟后到家',
      effEnjoy: '它放慢了脚步，这趟更容易撞见好东西',
      effTreat: '它记下了，这趟更容易多带一件小物回来',
      effHurryShort: '少走一成路',
      effEnjoyShort: '好卡概率更高',
      effTreatShort: '多带一件小物',
      tipsTitle: '头一回养它？四句就够',
      tips1: '先挑行李和见面礼（都可以不选），再点「送它出门」。',
      tips2: '回家会寄一张明信片：它遇到了谁、带回了什么，都写在上面。',
      tips3: '路上它会发消息，回一句会改变这趟的走向。',
      tips4: '背包里的特产可以装进便当盒；不想挑就按「随机」，装几件、什么口味都算数。',
      tipsOk: '知道了',
      tipsAgain: '新手提示',
      saveExport: '导出存档',
      saveImport: '导入存档',
      saveExported: '存档已导出，共 {n} 张明信片',
      saveReadOk: '读到 {n} 张明信片 · 再点一次「导入存档」覆盖本机存档',
      saveImported: '已导入 {n} 张明信片，导入前的存档另存了一份',
      saveBad: '这个文件不是猫猫旅行记的存档',
      saveNoApi: '当前客户端不支持选择文件，请升级 KuroCat',
      subGo: '不花便当 · 普通档起步',
      subBento: '好档概率↑ · 遇友概率↑',
      hintGo: '不消耗便当，随时都能出门一趟',
      hintBento: '消耗 1 个便当：普通 75→45%、少见 20→33%、稀有 5→17%、传说近 0→5%，遇上同伴 9%→16%',
      hintBoost: '按住不放，把今天的打字量换成加速；500 字 = 10 分钟',
      hintExportNewest: '把最新那张明信片存成 PNG 图片',
      hintBubble: '猫头顶那句话的气泡，开 / 关',
      hintDock: '猫旁边那条状态小条的开关',
      hintLetter: '旅途中它发消息时，额外弹一次系统通知',
      hintSfx: '按键与结算音效的开关',
      hintTips: '再看一遍新手三行说明',
      hintSaveOut: '把全部进度存成一个 json，换电脑搬过去用',
      hintSaveIn: '读入导出的 json，覆盖本机进度（会先备份）',
      hintTheme: '白天 / 黑夜配色切换',
      hintSaveCard: '把这张明信片存成图片',
      hintCopyCard: '复制成图片，直接贴到聊天里',
      hintPrep: '点一下带上，再点一下放下；什么都不选也能出门',
      hintNew: '6 小时内刚收到的，点开就算看过了',
      hintLegend: '同一座城把 4 个档位都收齐，格子会亮起来',
      hintLgCommon: '最常见的档位，路上大部分时候',
      hintLgRare: '比普通少见一些，句子里更安静',
      hintLgEpic: '难得碰上，卡面会换一套光',
      hintLgLegend: '最难得的一档，碰上就有专属配色和章',
      letterEmpty: '还没有来信',
      letterEmptyAway: '它刚走，还没到发消息的时候',
      givenBlock: '送出去的',
      givenEmpty: '还没把东西送出去过',
      detailLetters: '路上发来的话',
      detailLug: '行李',
      detailGiftGiven: '送出的礼物',
      detailGiftBack: '它的回礼',
      // 1.8.0 准备侧 / 天气 / 访客 / 桌上小物
      prepDraft: '它想去',
      draftReroll: '换一处',
      draftKm: '约 {km} 公里',
      hintDraft: '猫自己挑的下一站：{city}，{wx}。不想去可以换两处',
      hintDraftReroll: '换另一座城，一次出门最多换两处',
      draftLimit: '今天换够了，先走一趟吧',
      prepAdvice: '叮嘱一句',
      advSafe: '路上小心',
      advPolite: '别跟人吵架',
      advHappy: '玩得开心',
      advNone: '不叮嘱',
      hintAdvSafe: '它会更留意脚下，少惹麻烦',
      hintAdvPolite: '更容易在路上认识朋友（遇友 +4%）',
      hintAdvHappy: '更容易碰上好档（稀有 ↑）',
      charmOn: '带上红绳',
      charmTip: '红绳会替你挡住这一次的坏天气或坏运气，用掉就没了',
      hintCharm: '一次性护身符：这趟若淋雨或撞上坏事，自动抵掉',
      hintWx: '这趟是{wx}（{city}）。雾、雪、雨天更容易出好档',
      homeCity: '家里',
      hintMood: '现在{mood} · 精神 {e}/100',
      visitHere: '{name}蹲在门口，看样子等了一会儿了',
      visitCome: '有朋友来敲门',
      hintVisit: '{name} 会在门口待 12 小时，跟它说句话',
      visitWater: '添碗水',
      visitSit: '一起坐一会儿',
      visitBye: '送它走',
      hintVisitWater: '它会留下一件家乡的小物',
      hintVisitSit: '留下小物，同行次数 +1，它更高兴',
      hintVisitBye: '什么也不拿，它下次还会来',
      blockVisit: '来过谁',
      visitEmpty: '还没有朋友上门',
      visitGot: '留下了 {item}',
      visitMissed: '来过了，你没在',
      visitByeLog: '坐了一会儿就走了',
      deskOn: '把「{item}」摆到了桌上',
      deskOff: '把桌上的小物收起来了',
      deskToggle: '桌上小物',
      hintDeskOn: '点一下摆到猫旁小条上，再点收起来',
      hintDeskOff: '点一下收起来',
      hintDeskToggle: '猫旁小条上那件小物的开关',
      hintDeskDock: '桌上摆着：{item}',
      helpWaiting: '它还在等你回 · 剩 {min} 分钟',
      helpLate: '已经等很久了',
      helpMissed: '它自己想办法解决了',
      letterCalm: '（过了一会儿它又补了一句：应该是在忙吧。）',
      letterAskHelp: '它在等你回一句',
      effAidShort: '这趟顺了些',
      effAid: '它松了口气，剩下的路顺了不少',
      effSelfShort: '它自己解决',
      effSelf: '它自己解决了，回来话有点少',
      // 1.9.0 便当 / 菜谱 / 特产图鉴
      prepBento: '便当',
      prepMore: '更多设置 ▼',
      prepLess: '更多设置 ▲',
      hintPrepMore: '行李、见面礼、叮嘱都在这里，不收起来也可以开着',
      bentoQuiet: '默认随机装，想自己挑再点「自己挑」',
      bentoRandomBtn: '随机',
      hintBentoRandom: '件数和种类都随手抓，一到三件随便装',
      bentoPickBtn: '自己挑',
      bentoPickHide: '不用挑',
      hintBentoPick: '想自己选就展开食材条',
      bentoAutoPack: '盒子空着，随手抓了 {n} 件',
      bentoUnit: ' 件',
      bentoBoxLeft: '便当盒 ×{n}',
      bentoLastBtn: '上次那份',
      bentoAutoBtn: '随便配',
      bentoClear: '倒掉',
      hintBentoAdd: '点一下装进便当盒，一件算一份食材，装几件决定档位',
      hintBentoSlot: '点一下拿出来',
      hintBentoLast: '照上次那一盒再抓一遍，缺的就跳过',
      hintBentoAuto: '自动挑三件不同口味，收益最全',
      bentoEmptyTip: '空盒子，没什么味道',
      bentoFull: '这一盒已经装满三件了',
      bentoShort: '这件只剩这么多份了',
      bentoNoLast: '上次那盒的食材已经吃完',
      bentoNoFood: '背包里还没有能装的特产',
      effRare: '出好档 ↑{n}',
      effPal: '遇友 +{n}%',
      effTrinket: '小物 +{n}%',
      effEnergy: '精神 +{n}',
      effMood: '心情 ↑',
      effDry: '淋雨减半',
      subBentoN: '装了 {n} 件',
      dexSub: '特产 {a}/{b}',
      dexHead: '已认全 {a}/{b} 种特产 · {p}%',
      dexUnknown: '没拿到',
      dexCellTip: '{city}的{gift}（{taste}口）· 背包里 {n} 件',
      dexLockedTip: '去这座城带回特产就能点亮',
      dexTagTip: '特产按口味分五类：甜回精神、咸抬档位、辣多捡小物、鲜更容易遇友、清解湿气',
      dexEmpty: '还没有认全任何一样特产',
      asubWall: '收藏墙',
      asubDex: '特产图鉴',

      asubMap: '地图',
      mapSub: '走过 {a}/{b} 城',
      mapHome: '家',
      mapGot: '去过了',
      mapTodo: '还没去',
      mapNote: '点一个点，看这一城的明信片',
      hintMap: '每座城只知道方向和大致的公里数，地图就是这么画出来的',
      mapLocked: '这里还没去过',
      mosaicBtn: '明信片合辑',
      hintMosaic: '把每城最好的一张挑出来拼成一页图',
      mosaicTitle: '我的明信片合辑',
      mosaicSub: '这一页 {n} 张 · 全册 {a}/{b} 城',
      mosaicFoot: '每座城各挑一张最好的',
      mosaicSaved: '合辑已保存',
      yearBtn: '这一年',
      hintYear: '把这一年的账画成一张图片',
      yearTitle: '{y} 年',
      yearSub: '它出门 {n} 趟，走过 {c} 座城',
      yearFar: '去过最远',
      yearWx: '最常遇到的天气',
      yearFest: '赶上节日',
      yearBest3: '这一年最好看的几张',
      yearEmpty: '这一年还没出门',
      yearSaved: '年度回顾已保存',
      yearFoot: '一年一走，下一趟还在等着',
      blockRecipe: '菜谱册',
      recipeEmpty: '还没做过便当',
      recipeTimes: '做过 {n} 次',
      recipeNew: '新菜谱：{name}',
      howN0: '空盒子也算一种',
      howN1: '只装一件',
      howN2: '装两件',
      howMix: '三件不同口味',
      howSweet: '三件都是甜的',
      howSalt: '三件都是咸的',
      howSpicy: '三件都是辣的',
      howSavory: '三件都是鲜的',
      howLight: '三件都是清的',
    },
    en: {
      title: 'Cat Travel Notes',
      sub: 'Send it out, and a postcard will come back',
      home: 'At home',
      away: 'Traveling',
      go: 'Send it out',
      goBento: 'Send with bento',
      boost: 'Hold to boost',
      boostShort: 'Not enough energy, type a bit more',
      boostDone: 'Tailwind!',
      streak: 'Tailwind',
      tabInbox: 'Mailbox',
      tabAlbum: 'Album',
      tabBag: 'Bag',
      bagGift: 'Souvenirs',
      bagPal: 'Friends met',
      statTrips: 'Trips',
      statCards: 'Postcards',
      statPlaces: 'Cities',
      emptyMail: 'No postcards yet, send the cat out first',
      emptyBag: 'The bag is still empty',
      saved: 'Postcard saved',
      copied: 'Copied to clipboard',
      fail: 'Save failed, try again',
      exportNewest: 'Export newest',
      saveThis: 'Save this postcard',
      copyThis: 'Copy image',
      dateLbl: 'Sent on',
      giftLbl: 'Souvenir',
      palLbl: 'Companion',
      eggLbl: 'On the way',
      trinketLbl: 'Trinket',
      blockTrinket: 'Small finds',
      none: '—',
      locked: 'Not visited',
      lockedEntry: '??',
      unknown: '???',
      clue: '{km} km to the {dir}',
      energy: 'Typing energy',
      energyCan: '{n} boosts · about {m} min',
      energyNone: 'No boost ready · daily quota used',
      energyHint: '{keys} chars today · {used} used',
      energyRule: '500 chars = 10 min',
      themeToNight: 'Switch to night',
      themeToDay: 'Switch to day',
      inboxSub: 'Newest first',
      albumSub: '{a}/{b} cities · {c} full house',
      wallFilterAll: 'All',
      wallFilterGot: 'Visited',
      wallFilterTodo: 'Not yet',
      wallRegion: '{a}/{b} cities',
      wallStars: 'best {n}★',
      wallSum: '{a}/{b} cities · {c} full house · {m} trips this month',
      wallEmpty: 'No postcards in this group yet',
      monthBtn: 'Monthly report',
      monthEmpty: 'No trips this month yet — send it out first',
      monthSaved: 'Report saved',
      monthTitle: 'Monthly Travel Report',
      monthTrips: 'trips',
      monthCities: 'cities',
      monthKm: 'km',
      monthCards: 'postcards',
      monthRare: 'Rarest pull',
      monthPal: 'Friends met',
      monthGift: 'Souvenirs',
      monthTop: 'Most visited',
      monthFoot: 'KuroCat · Cat Travel Notes',
      palOld: 'Old pal',
      palTrips: '{n} trips together',
      oldPalLine: 'Already old pals with {name} — it led the way all day.',
      detailPalOld: '{name} (old pal · {n} trips)',
      hintMonth: 'Draw this month trips, cities and distance into one image',
      hintWallAll: 'Show all 34 cities',
      hintWallGot: 'Only cities you already have postcards from',
      hintWallTodo: 'Only cities you have not visited',
      bagSub: 'This volume',
      guideTitle: 'No postcards yet, send the cat out first',
      guide1k: 'Send it out',
      guide1v: 'Destination stays secret, only a direction clue',
      guide2k: 'Keep typing',
      guide2v: '500 chars = 10 min, hold to hurry it home',
      guide3k: 'Open the mail',
      guide3v: 'Each postcard unlocks one entry of that city',
      guideGo: 'Send it out',
      blockBook: 'This book',
      blockRar: 'Collection',
      blockTrail: 'Recent steps',
      trailEmpty: 'No steps yet',
      citiesDone: '{a}/{b} cities',
      fullHouses: '{n} full house',
      bentoSent: 'Bento packed, maybe better scenery today',
      goSent: 'Off it goes with a small bag, destination is a secret',
      gotCard: 'mailed a postcard back',
      note: '100% local and offline · aggregate counts only · never records what you type',
      cityCount: '{n} cards',
      fullHall: 'Full house {a}/4',
      fullDone: 'Full house complete',
      entryIntro: 'About',
      entrySight: 'Sights',
      entryFood: 'Food',
      entryHeritage: 'Heritage',
      cardsThis: 'Cards of this city',
      dup: 'No. {n}',
      bubbleTitle: 'Your cat is back',
      bubbleSub: 'A {tier} postcard from {city} · card no.{n} today',
      bubbleAction: 'Open',
      sound: 'Sound',
      bubbleToggle: 'Pet bubble',
      dockToggle: 'Side dock',
      energyUnit: 'chars',
      oldPal: 'old pal',
      regularTag: 'Regular',
      festTag: 'Festival',
      palUp: '{name} has become an old pal',
      palUpSub: 'Third trip together · card no.{n} from {city}',
      prepLug: 'Luggage',
      prepNoLug: 'None',
      prepGift: 'Gift',
      prepGiftEmpty: 'Nothing to bring yet',
      prepAuto: 'Auto',
      prepAutoTip: 'Pick the item you have the most of',
      prepGiftTip: 'Tap to bring it, tap again for auto',
      prepNoGift: 'Empty paw',
      letterToggle: 'Message alert',
      letterNotifyOn: 'Message alerts on — you will get a system notice mid-trip',
      subCards: 'Postcards',
      subLetters: 'On the road',
      lettersSub: 'What it said along the way',
      letterOnRoad: 'On the road',
      letterAsk: 'Reply to it (this changes the trip)',
      effHurry: 'It sped up: the rest of the way shrank by a tenth, home in about {min} min',
      effEnjoy: 'It slowed down: a better chance of something good this trip',
      effTreat: 'Noted: a better chance of one more little thing on the way back',
      effHurryShort: 'Shorter walk',
      effEnjoyShort: 'Better card odds',
      effTreatShort: 'One extra trinket',
      tipsTitle: 'First time? Four lines is enough',
      tips1: 'Pick luggage and a gift (both optional), then tap Send it out.',
      tips2: 'It comes back with a postcard: who it met and what it brought.',
      tips3: 'It texts along the way; a reply changes how the trip goes.',
      tips4: 'Souvenirs can be packed into a bento; tap Random if you would rather not choose.',
      tipsOk: 'Got it',
      tipsAgain: 'Quick tips',
      saveExport: 'Export save',
      saveImport: 'Import save',
      saveExported: 'Save exported, {n} postcards',
      saveReadOk: 'Read {n} postcards · tap Import again to overwrite this computer',
      saveImported: 'Imported {n} postcards; the old save was kept aside',
      saveBad: 'That file is not a Cat Travel Notes save',
      saveNoApi: 'This client cannot pick files — please update KuroCat',
      subGo: 'No bento · starts at common',
      subBento: 'Better odds · more friends',
      hintGo: 'Free walk — no bento used, go any time',
      hintBento: 'Spend 1 bento: common 75→45%, rare 20→33%, epic 5→17%, legend ~0→5%, friends 9%→16%',
      hintBoost: 'Press and hold to turn today’s typing into a speed-up; 500 chars = 10 min',
      hintExportNewest: 'Save the newest postcard as a PNG image',
      hintBubble: 'Toggle the speech bubble above the cat',
      hintDock: 'Toggle the small status strip beside the cat',
      hintLetter: 'Also fire a system notice when it texts mid-trip',
      hintSfx: 'Toggle key and result sound effects',
      hintTips: 'Show the three-line starter tips again',
      hintSaveOut: 'Save all progress into one json to move to another computer',
      hintSaveIn: 'Load an exported json and overwrite this computer (backed up first)',
      hintTheme: 'Switch day / night colours',
      hintSaveCard: 'Save this postcard as an image',
      hintCopyCard: 'Copy as an image to paste in chat',
      hintPrep: 'Tap to bring, tap again to put back; going out with nothing is fine',
      hintNew: 'Arrived within the last 6 hours — opening it marks it read',
      hintLegend: 'Collect all 4 tiers of one city and the slots light up',
      hintLgCommon: 'The most common tier — most of the road',
      hintLgRare: 'Less common than common; quieter lines',
      hintLgEpic: 'Rare — the card lights up differently',
      hintLgLegend: 'The rarest tier — its own palette and stamp',
      letterEmpty: 'No messages yet',
      letterEmptyAway: 'Just left, nothing to report yet',
      givenBlock: 'Given away',
      givenEmpty: 'Nothing given away yet',
      detailLetters: 'Messages from the road',
      detailLug: 'Luggage',
      detailGiftGiven: 'Gift given',
      detailGiftBack: 'Gift back',
      prepDraft: 'Heading to',
      draftReroll: 'Change',
      draftKm: '~{km} km',
      hintDraft: 'The cat picked {city}, {wx}. You can change it twice',
      hintDraftReroll: 'Swap for another city (twice per outing)',
      draftLimit: 'That is enough changing, time to go',
      prepAdvice: 'A word before it leaves',
      advSafe: 'Take care',
      advPolite: 'Be nice',
      advHappy: 'Have fun',
      advNone: 'Nothing',
      hintAdvSafe: 'It will be more careful on the road',
      hintAdvPolite: 'Easier to make friends (+4%)',
      hintAdvHappy: 'Better chance of a good card',
      charmOn: 'Red string',
      charmTip: 'The red string blocks one piece of bad luck, then it is gone',
      hintCharm: 'One-shot charm: cancels rain or a bad event this trip',
      hintWx: 'Weather this trip: {wx} ({city}). Fog, snow and rain help rarer cards',
      homeCity: 'home',
      hintMood: 'Feeling {mood} · energy {e}/100',
      visitHere: '{name} is waiting at the door',
      visitCome: 'A friend knocked',
      hintVisit: '{name} stays for 12 hours, go say hello',
      visitWater: 'Give water',
      visitSit: 'Sit a while',
      visitBye: 'See it off',
      hintVisitWater: 'Leaves a souvenir from home',
      hintVisitSit: 'Leaves a souvenir, trip count +1, happier',
      hintVisitBye: 'Takes nothing, will come again',
      blockVisit: 'Who visited',
      visitEmpty: 'No visitors yet',
      visitGot: 'Left {item}',
      visitMissed: 'Came by, you were out',
      visitByeLog: 'Stayed a moment, then left',
      deskOn: 'Put "{item}" on the desk',
      deskOff: 'Cleared the desk',
      deskToggle: 'Desk item',
      hintDeskOn: 'Tap to show it on the side dock, tap again to put it away',
      hintDeskOff: 'Tap to put it away',
      hintDeskToggle: 'Show the desk item on the side dock',
      hintDeskDock: 'On the desk: {item}',
      helpWaiting: 'Still waiting for you · {min} min left',
      helpLate: 'Waiting for a long time',
      helpMissed: 'It figured it out alone',
      letterCalm: '(A moment later it added: probably busy.)',
      letterAskHelp: 'It is waiting for your word',
      effAidShort: 'Smoother trip',
      effAid: 'It breathed out, the rest of the road went easier',
      effSelfShort: 'On its own',
      effSelf: 'It sorted it out alone, and came back quieter',
      prepBento: 'Bento',
      prepMore: 'More ▼',
      prepLess: 'More ▲',
      hintPrepMore: 'Luggage, a gift and a parting word live in here',
      bentoQuiet: 'Random by default; open "Pick myself" to choose',
      bentoRandomBtn: 'Random',
      hintBentoRandom: 'A random count and random items, one to three',
      bentoPickBtn: 'Pick myself',
      bentoPickHide: 'Done',
      hintBentoPick: 'Open the ingredient list to choose yourself',
      bentoAutoPack: 'Box was empty, grabbed {n} at random',
      bentoUnit: ' items',
      bentoBoxLeft: 'Boxes ×{n}',
      bentoLastBtn: 'Same as last',
      bentoAutoBtn: 'Pick for me',
      bentoClear: 'Empty',
      hintBentoAdd: 'Tap to pack it; each item is one portion and the count sets the tier',
      hintBentoSlot: 'Tap to take it out',
      hintBentoLast: 'Refill with the same items as last time, skipping what is gone',
      hintBentoAuto: 'Auto-pick three different tastes for the widest bonus',
      bentoEmptyTip: 'Empty box, not much flavour',
      bentoFull: 'The box already holds three',
      bentoShort: 'Only that many portions left',
      bentoNoLast: 'The items from last time are used up',
      bentoNoFood: 'No souvenir in the bag can be packed yet',
      effRare: 'Better tier ↑{n}',
      effPal: 'Friends +{n}%',
      effTrinket: 'Finds +{n}%',
      effEnergy: 'Energy +{n}',
      effMood: 'Mood ↑',
      effDry: 'Rain halved',
      subBentoN: '{n} items packed',
      dexSub: 'Souvenirs {a}/{b}',
      dexHead: '{a}/{b} souvenirs found · {p}%',
      dexUnknown: 'not yet',
      dexCellTip: '{gift} from {city} ({taste}) · {n} in the bag',
      dexLockedTip: 'Bring one home from that city to light it up',
      dexTagTip: 'Five tastes: sweet restores energy, salt raises the tier, spicy finds more, savoury meets friends, light dries the rain',
      dexEmpty: 'No souvenir found yet',
      asubWall: 'Collection wall',
      asubDex: 'Souvenir index',

      asubMap: 'Map',
      mapSub: '{a}/{b} cities walked',
      mapHome: 'Home',
      mapGot: 'Visited',
      mapTodo: 'Not yet',
      mapNote: 'Tap a dot to open that city',
      hintMap: 'Each city is only known by a direction and a rough distance — that is exactly how this map is drawn',
      mapLocked: 'Never been here',
      mosaicBtn: 'Postcard set',
      hintMosaic: 'Pick the best card of each city and tile them into one image',
      mosaicTitle: 'My postcard set',
      mosaicSub: '{n} cards on this page · {a}/{b} cities',
      mosaicFoot: 'One best card per city',
      mosaicSaved: 'Postcard set saved',
      yearBtn: 'This year',
      hintYear: 'Draw the whole year into one image',
      yearTitle: '{y}',
      yearSub: '{n} trips, {c} cities',
      yearFar: 'Farthest',
      yearWx: 'Most common weather',
      yearFest: 'Festival trips',
      yearBest3: 'Best cards of the year',
      yearEmpty: 'No trip this year yet',
      yearSaved: 'Year review saved',
      yearFoot: 'One year walked, the next trip is waiting',
      blockRecipe: 'Recipe book',
      recipeEmpty: 'No bento made yet',
      recipeTimes: 'made {n}×',
      recipeNew: 'New recipe: {name}',
      howN0: 'An empty box counts too',
      howN1: 'Pack one item',
      howN2: 'Pack two items',
      howMix: 'Three different tastes',
      howSweet: 'Three sweet items',
      howSalt: 'Three salty items',
      howSpicy: 'Three spicy items',
      howSavory: 'Three savoury items',
      howLight: 'Three light items',
    },
  };

  var state = {
    lang: 'zh',
    ready: false,
    catSnap: null,
    catImg: null,
    catName: '',
    tab: 'inbox',
    inboxTab: 'cards',
    wallFilter: 'all', // 1.7.0 收藏墙筛选：all / got / todo
    albumTab: 'wall', // 1.9.0 相册子页：wall / dex
    moreOpen: false, // 1.9.1 准备区「更多设置」是否展开
    bentoOpen: false, // 1.9.1 便当食材条是否展开
    theme: 'day',
    detail: null,
    cityView: null,
    bridgeBubble: true,
    bridgeDock: true,
    bridgeDesk: true,
    sfx: true,
    letterNotify: false,
    todayKeys: 0,
    timer: null,
    toastTimer: null,
  };

  var store = {
    v: 3,
    cards: [],
    city: {},
    trip: null,
    bento: 0,
    lastDay: '',
    bag: {},
    pals: [],
    usedKeys: 0,
    energyDay: '',
    stats: { trips: 0, boostTiles: 0 },
    trinkets: {},
    palCount: {},
    letters: [], // 1.6.0 本次旅途里的来信，回家后归档进明信片
    pity: { c: 0, r: 0 }, // 1.6.0 稀有度保底计数
    luggage: '', // 1.6.0 记住上次带的行李
    giftSel: 'auto', // 1.6.0 auto / 物品名 / ''
    given: {}, // 1.6.0 送出去的礼物
    seenTips: 0, // 1.6.1 新手提示是否已关掉
    // 1.8.0：精神与心情（只影响文案与倾向，不锁门）
    cat: { energy: 72, mood: 2, day: '' },
    visits: { now: null, log: [] }, // 1.8.0 门口的朋友
    desk: '', // 1.8.0 摆在猫旁小条上的小物
    advice: '', // 1.8.0 出门前叮嘱的那一句
    charm: 0, // 1.8.0 护身符：还有几根红绳
    // 1.9.0：便当组装、菜谱册、特产图鉴
    bentoPick: [], // 这一盒正在装的食材（最多 3 件）
    bentoLast: [], // 上次带出门的那一盒
    recipes: {}, // 做过的便当菜谱
    giftFirst: {}, // 每件特产第一次拿到的日期
    mapPts: null, // 2.0.0 地图上每个点的位置，用来做点击命中
  };

  // ---------------- 小工具 ----------------

  function t() {
    return TEXT[state.lang] || TEXT.zh;
  }

  function $(id) {
    return document.getElementById(id);
  }

  function setText(id, txt) {
    var el = $(id);
    if (el) el.textContent = txt;
  }

  // 1.2.0：昼夜主题，只切 body 上的 data-theme，配色全在 CSS 变量里
  function applyTheme() {
    var b = document.body;
    if (!b) return;
    var night = state.theme === 'night';
    b.setAttribute('data-theme', night ? 'night' : 'day');
    var btn = $('btn-theme');
    if (btn) {
      btn.textContent = night ? '☀' : '☾';
      btn.setAttribute('title', night ? t().themeToDay : t().themeToNight);
      btn.setAttribute('aria-label', night ? t().themeToDay : t().themeToNight);
    }
  }

  function pad(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  function fmt(tpl, map) {
    return String(tpl).replace(/\{(\w+)\}/g, function (m, k) {
      return map && map[k] != null ? map[k] : m;
    });
  }

  function todayIso() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function fmtDate(ts) {
    var d = new Date(ts);
    return d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate());
  }

  function fmtClock(sec) {
    var s = Math.max(0, Math.floor(sec));
    var h = Math.floor(s / 3600);
    var m = Math.floor((s % 3600) / 60);
    var r = s % 60;
    return h + ':' + pad(m) + ':' + pad(r);
  }

  function fmtMin(min) {
    var m = Math.max(0, Math.round(min));
    if (m >= 60) return Math.floor(m / 60) + ' 小时 ' + (m % 60) + ' 分';
    return m + ' 分钟';
  }

  function destById(id) {
    for (var i = 0; i < DEST.length; i++) {
      if (DEST[i].id === id) return DEST[i];
    }
    return DEST[0];
  }

  function rarityOf(key) {
    return RARITY[key] || RARITY.common;
  }

  function rarityLabel(key) {
    var r = rarityOf(key);
    return state.lang === 'zh' ? r.zh : r.en;
  }

  function hashOf(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function pseudo(seed, i) {
    var x = Math.sin(seed * 0.0001 + i * 12.9898) * 43758.5453;
    return x - Math.floor(x);
  }

  function cityOf(id) {
    if (!store.city[id]) store.city[id] = { count: 0, best: '', rar: {}, last: 0 };
    return store.city[id];
  }

  function peekCity(id) {
    return store.city[id] || { count: 0, best: '', rar: {}, last: 0 };
  }

  function obtainedCount() {
    var n = 0;
    Object.keys(store.city).forEach(function (k) {
      if (store.city[k] && store.city[k].count > 0) n++;
    });
    return n;
  }

  function bestCardOf(id) {
    for (var i = store.cards.length - 1; i >= 0; i--) {
      if (store.cards[i].d === id) return store.cards[i];
    }
    var c = peekCity(id);
    if (c.count > 0) {
      return { id: 'syn-' + id, d: id, r: c.best || 'common', t: c.last || Date.now(), g: destById(id).gift, p: '' };
    }
    return null;
  }

  // ---------------- 1.7.0 收藏墙 / 月度战报 ----------------

  function regionOf(id) {
    for (var i = 0; i < REGIONS.length; i++) {
      if (REGIONS[i].ids.indexOf(id) >= 0) return REGIONS[i];
    }
    return null;
  }

  function regionLabel(reg) {
    return state.lang === 'zh' ? reg.zh : reg.en;
  }

  function starRow(best) {
    var n = STAR_OF[best] || 0;
    var s = '';
    for (var i = 0; i < 4; i++) s += i < n ? '★' : '☆';
    return s;
  }

  function regionGot(reg) {
    var got = 0;
    for (var i = 0; i < reg.ids.length; i++) {
      if ((peekCity(reg.ids[i]).count || 0) > 0) got++;
    }
    return got;
  }

  function regionFull(reg) {
    var n = 0;
    for (var i = 0; i < reg.ids.length; i++) {
      var c = peekCity(reg.ids[i]);
      if ((c.count || 0) < 1) continue;
      var got = 0;
      for (var j = 0; j < RARITY_KEYS.length; j++) if (c.rar && c.rar[RARITY_KEYS[j]]) got++;
      if (got >= 4) n++;
    }
    return n;
  }

  function monthKey(ts) {
    var d = new Date(ts);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1);
  }

  function monthStats(ts) {
    var key = monthKey(ts || Date.now());
    var out = {
      key: key,
      trips: 0,
      cards: 0,
      km: 0,
      cities: {},
      cityCount: 0,
      rar: { common: 0, rare: 0, epic: 0, legend: 0 },
      best: '',
      pals: {},
      palCount: 0,
      gifts: {},
      giftCount: 0,
      top: '',
      topN: 0,
    };
    for (var i = 0; i < store.cards.length; i++) {
      var c = store.cards[i];
      if (monthKey(Number(c.t) || 0) !== key) continue;
      var dest = destById(c.d);
      out.cards += 1;
      out.km += Number(dest.km) || 0;
      out.cities[c.d] = (out.cities[c.d] || 0) + 1;
      out.rar[c.r] = (out.rar[c.r] || 0) + 1;
      if (!out.best || RARITY_KEYS.indexOf(c.r) > RARITY_KEYS.indexOf(out.best)) out.best = c.r;
      if (c.p) out.pals[c.p] = (out.pals[c.p] || 0) + 1;
      if (c.g) out.gifts[c.g] = (out.gifts[c.g] || 0) + 1;
    }
    out.cityCount = Object.keys(out.cities).length;
    out.palCount = Object.keys(out.pals).length;
    out.giftCount = Object.keys(out.gifts).length;
    Object.keys(out.cities).forEach(function (k) {
      if (out.cities[k] > out.topN) {
        out.topN = out.cities[k];
        out.top = k;
      }
    });
    out.trips = out.cards; // 一张明信片 = 一趟出门
    return out;
  }

  function topKeys(obj, n) {
    return Object.keys(obj)
      .sort(function (a, b) {
        return obj[b] - obj[a];
      })
      .slice(0, n);
  }

  function entriesOf(dest) {
    var out = [{ k: 'intro', v: dest.intro }];
    var i;
    for (i = 0; i < dest.sights.length; i++) out.push({ k: 'sight', v: dest.sights[i] });
    for (i = 0; i < dest.foods.length; i++) out.push({ k: 'food', v: dest.foods[i] });
    for (i = 0; i < dest.heritage.length; i++) out.push({ k: 'heritage', v: dest.heritage[i] });
    return out;
  }

  function unlockedEntries(dest) {
    var c = peekCity(dest.id);
    return Math.min(entriesOf(dest).length, Math.max(0, c.count || 0));
  }

  // ---------------- 桌面桥接 ----------------

  var bridge = {
    bubble: null,
    dock: null,
    pet: null,
    supportsCountdown: false,
    supportsProgress: false,
    lastDockKey: '',
    lastProgressBucket: -1,
    actLast: {},
    actCount: 0,
    actWindowAt: 0,
    init: function (api) {
      if (!api) return;
      if (api.bubble && typeof api.bubble.show === 'function') bridge.bubble = api.bubble;
      if (api.dock && typeof api.dock.set === 'function') {
        bridge.dock = api.dock;
        bridge.supportsCountdown = !!api.dock.supportsCountdown;
        bridge.supportsProgress = !!api.dock.supportsProgress;
      }
      if (api.pet) bridge.pet = api.pet;
    },
    clip: function (s, n) {
      s = String(s == null ? '' : s);
      return s.length <= n ? s : s.slice(0, n - 1) + '…';
    },
    say: function (opt) {
      if (!bridge.bubble || !state.bridgeBubble || !opt) return false;
      var ttl = Math.round(Number(opt.ttlMs) || 12000);
      if (!isFinite(ttl) || ttl < 2500) ttl = 2500;
      if (ttl > 60000) ttl = 60000;
      var payload = { title: bridge.clip(opt.title, 72), ttlMs: ttl };
      if (opt.sub) payload.sub = bridge.clip(opt.sub, 84);
      if (opt.icon) payload.icon = opt.icon;
      if (opt.actionLabel) payload.actionLabel = bridge.clip(opt.actionLabel, 16);
      if (opt.accent) payload.accent = opt.accent;
      try {
        bridge.bubble.show(payload);
        return true;
      } catch (e) {
        return false;
      }
    },
    slot: function (opt) {
      if (!bridge.dock || !state.bridgeDock || !opt) return false;
      var progKey = typeof opt.progress === 'number' && isFinite(opt.progress) ? opt.progress.toFixed(2) : '';
      var key = [
        opt.value,
        opt.unit || '',
        opt.badge || '',
        opt.countdownTo || '',
        progKey,
        opt.onFinishBubble ? opt.onFinishBubble.title : '',
      ].join('|');
      if (key === bridge.lastDockKey) return true;
      var payload = { value: bridge.clip(opt.value, 16) };
      if (opt.unit) payload.unit = bridge.clip(opt.unit, 10);
      if (opt.badge) payload.badge = bridge.clip(opt.badge, 12);
      if (opt.tooltip) payload.tooltip = bridge.clip(opt.tooltip, 60);
      if (opt.accent) payload.accent = opt.accent;
      if (bridge.supportsProgress && typeof opt.progress === 'number' && isFinite(opt.progress)) {
        payload.progress = Math.max(0, Math.min(1, opt.progress));
      }
      if (bridge.supportsCountdown && typeof opt.countdownTo === 'number' && opt.countdownTo > 0) {
        payload.countdownTo = opt.countdownTo;
        if (opt.onFinish) payload.onFinish = opt.onFinish;
        if (opt.onFinishBubble) payload.onFinishBubble = opt.onFinishBubble;
        if (opt.onFinishNext) payload.onFinishNext = opt.onFinishNext;
      }
      try {
        bridge.dock.set(payload);
        bridge.lastDockKey = key;
        return true;
      } catch (e) {
        return false;
      }
    },
    clear: function () {
      bridge.lastDockKey = '';
      bridge.lastProgressBucket = -1;
      if (!bridge.dock) return;
      try {
        bridge.dock.clear();
      } catch (e) {}
    },
  };

  function petRemind(text) {
    if (window.KuroSkill && window.KuroSkill.pet && typeof window.KuroSkill.pet.remind === 'function') {
      try {
        window.KuroSkill.pet.remind(text).then(function () {}).catch(function () {});
      } catch (e) {}
    }
  }

  // ---- 1.5.0：让猫真做动作 / 真叫（需 pet.react 权限；老客户端静默跳过）----
  function hostAct(action, ms, sound) {
    var pet = bridge.pet;
    if (!pet) return;
    try {
      if (action && typeof pet.react === 'function') {
        var now = Date.now();
        if (now - bridge.actWindowAt > 60000) {
          bridge.actWindowAt = now;
          bridge.actCount = 0;
        }
        if (bridge.actCount < 4 && !(bridge.actLast[action] && now - bridge.actLast[action] < 2000)) {
          bridge.actLast[action] = now;
          bridge.actCount += 1;
          var r = pet.react(action, { durationMs: ms || 2000 });
          if (r && typeof r.catch === 'function') r.catch(function () {});
        }
      }
      if (sound && state.sfx && typeof pet.playSfx === 'function') {
        var s = pet.playSfx(sound);
        if (s && typeof s.catch === 'function') s.catch(function () {});
      }
    } catch (e) {}
  }

  // ---------------- 音效（WebAudio 现场合成，无外链） ----------------

  var sfx = {
    ctx: null,
    noise: null,
    noiseGain: null,
    ensure: function () {
      if (sfx.ctx) return sfx.ctx;
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        sfx.ctx = new AC();
      } catch (e) {
        sfx.ctx = null;
      }
      return sfx.ctx;
    },
    live: function () {
      return !!(state.sfx && sfx.ensure());
    },
    tick: function () {
      if (!sfx.live()) return;
      var ctx = sfx.ctx;
      try {
        var o = ctx.createOscillator();
        var g = ctx.createGain();
        o.type = 'square';
        o.frequency.setValueAtTime(720, ctx.currentTime);
        o.frequency.exponentialRampToValueAtTime(1180, ctx.currentTime + 0.07);
        g.gain.setValueAtTime(0.0001, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.09, ctx.currentTime + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.11);
        o.connect(g);
        g.connect(ctx.destination);
        o.start();
        o.stop(ctx.currentTime + 0.12);
      } catch (e) {}
    },
    whoosh: function (on) {
      if (!sfx.live()) return;
      var ctx = sfx.ctx;
      try {
        if (on) {
          if (sfx.noise) return;
          var len = Math.floor(ctx.sampleRate * 1.2);
          var buf = ctx.createBuffer(1, len, ctx.sampleRate);
          var data = buf.getChannelData(0);
          for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.6;
          var src = ctx.createBufferSource();
          src.buffer = buf;
          src.loop = true;
          var bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(420, ctx.currentTime);
          bp.frequency.linearRampToValueAtTime(1500, ctx.currentTime + 0.9);
          bp.Q.value = 1.1;
          var g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, ctx.currentTime);
          g.gain.linearRampToValueAtTime(0.07, ctx.currentTime + 0.25);
          src.connect(bp);
          bp.connect(g);
          g.connect(ctx.destination);
          src.start();
          sfx.noise = src;
          sfx.noiseGain = g;
        } else if (sfx.noise) {
          var gg = sfx.noiseGain;
          var nn = sfx.noise;
          sfx.noise = null;
          sfx.noiseGain = null;
          try {
            gg.gain.cancelScheduledValues(ctx.currentTime);
            gg.gain.setValueAtTime(gg.gain.value, ctx.currentTime);
            gg.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.22);
          } catch (e) {}
          setTimeout(function () {
            try {
              nn.stop();
            } catch (e) {}
          }, 300);
        }
      } catch (e) {}
    },
    chime: function (tier) {
      if (!sfx.live()) return;
      var ctx = sfx.ctx;
      var notes = tier === 'legend' ? [523, 659, 784, 1046] : tier === 'epic' ? [523, 659, 880] : [523, 784];
      try {
        for (var i = 0; i < notes.length; i++) {
          (function (f, idx) {
            var o = ctx.createOscillator();
            var g = ctx.createGain();
            o.type = 'sine';
            o.frequency.value = f;
            var at = ctx.currentTime + idx * 0.13;
            g.gain.setValueAtTime(0.0001, at);
            g.gain.exponentialRampToValueAtTime(0.11, at + 0.02);
            g.gain.exponentialRampToValueAtTime(0.0001, at + 0.55);
            o.connect(g);
            g.connect(ctx.destination);
            o.start(at);
            o.stop(at + 0.6);
          })(notes[i], i);
        }
      } catch (e) {}
    },
  };

  function showToast(msg) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () {
      el.hidden = true;
    }, 2800);
  }

  // ---------------- 行程 ----------------

  function tripRemainMs() {
    if (!store.trip) return 0;
    return Math.max(0, store.trip.returnAt - Date.now());
  }

  function tripTotalMs() {
    if (!store.trip) return 0;
    return Math.max(1, store.trip.returnAt - store.trip.departAt);
  }

  function tripProgress() {
    if (!store.trip) return 0;
    var used = Date.now() - store.trip.departAt;
    return Math.max(0, Math.min(1, used / tripTotalMs()));
  }

  function isAway() {
    return !!store.trip && tripRemainMs() > 0;
  }

  function availableTiles() {
    var left = Math.max(0, (Number(state.todayKeys) || 0) - (Number(store.usedKeys) || 0));
    return { tiles: Math.floor(left / KEYS_PER_TILE), left: left };
  }

  function pickRare(useBento) {
    var bonus = Math.min(MAX_BOOST_PCT, (Number(store.stats.boostTiles) || 0) * 1);
    if (store.trip && store.trip.streak) bonus = Math.min(MAX_BOOST_PCT, bonus + 5);
    // 1.6.0：回一句「多玩会儿」这次会更容易出好档
    var extra = store.trip ? Number(store.trip.rareBonus) || 0 : 0;
    // 1.9.0：便当按装了几件分成四档，口味再往上叠
    var bt = store.trip && store.trip.bt ? store.trip.bt : null;
    var tier = bt ? Math.max(0, Math.min(3, Number(bt.n) || 0)) : useBento ? 0 : -1;
    var w;
    if (tier < 0) {
      w = { common: 75, rare: 20, epic: 5, legend: 0.001 };
    } else {
      var W = BENTO_WEIGHT[tier];
      w = { common: W.common, rare: W.rare, epic: W.epic, legend: W.legend };
    }
    // 1.8.0：雾 / 雪 / 雨天地机会多一点；叮嘱「玩得开心」也抬一点
    var wx = store.trip ? store.trip.weather : '';
    var wxUp = { fog: 8, snow: 6, rain: 4 };
    var up = wxUp[wx] || 0;
    if (store.trip && store.trip.advice === 'happy') up += 3;
    // 1.9.0：咸口食材每件再抬一点
    if (bt && bt.saltN) up += 4 * Number(bt.saltN || 0);
    w.legend += up * 0.06;
    w.epic += up * 0.2;
    w.rare += up * 0.4;
    w.legend += bonus * 0.5;
    w.epic += bonus * 0.3;
    w.rare += bonus * 0.2 + extra * 0.6;
    w.epic += extra * 0.15;
    w.common = Math.max(6, w.common - bonus - extra);
    var total = 0;
    var i;
    for (i = 0; i < RARITY_KEYS.length; i++) total += w[RARITY_KEYS[i]];
    var roll = Math.random() * total;
    var key = 'common';
    for (i = 0; i < RARITY_KEYS.length; i++) {
      roll -= w[RARITY_KEYS[i]];
      if (roll <= 0) {
        key = RARITY_KEYS[i];
        break;
      }
    }
    key = applyPity(key); // 1.6.0 保底
    notePity(key);
    return key;
  }

  function goOut(useBento) {
    if (isAway()) return;
    // 2.0.0：目的地与天气都在出门这一刻才摇，出门前不再预告
    var dest = DEST[Math.floor(Math.random() * DEST.length)];
    var outWx = pickWeather(dest.id);
    var minutes = DURATION_STEPS[Math.floor(Math.random() * DURATION_STEPS.length)];
    // 1.9.0：带便当 = 消耗一个便当盒 + 盒里的食材；盒子空着就随手抓几件
    var pick = useBento ? bentoPicks() : [];
    var autoPacked = 0;
    if (useBento && !pick.length) {
      pick = bentoRandomPick();
      autoPacked = pick.length;
    }
    var bt = null;
    if (useBento && store.bento > 0) {
      store.bento -= 1;
      for (var pi = 0; pi < pick.length; pi++) {
        var nm = pick[pi];
        store.bag[nm] = Math.max(0, (Number(store.bag[nm]) || 0) - 1);
        if (store.bag[nm] <= 0) delete store.bag[nm];
      }
      var sum = bentoSum(pick);
      bt = { n: pick.length, tags: pick.map(tagOf), saltN: sum.tags.salt || 0 };
      store.bentoLast = pick.slice();
      noteRecipe(bentoRecipeOf(pick));
      store.bentoPick = [];
    }
    var lug = lugByKey(store.luggage) ? store.luggage : '';
    store.trip = {
      dest: dest.id,
      departAt: Date.now(),
      returnAt: Date.now() + minutes * 60000,
      bento: !!useBento,
      bt: bt,
      boostTiles: 0,
      streak: false,
      lug: lug,
      gift: resolveGift(),
      plan: [],
      rareBonus: 0,
      treat: 0,
      hurried: 0,
      weather: outWx,
      advice: store.advice || '',
      charm: Number(store.charm) > 0 ? 1 : 0,
      askMissed: 0,
    };
    planLetters(store.trip);
    store.letters = [];
    store.stats.trips = (Number(store.stats.trips) || 0) + 1;
    persist();
    render();
    updateDock(true);
    showToast(useBento ? (autoPacked ? fmt(t().bentoAutoPack, { n: autoPacked }) : t().bentoSent) : t().goSent);
    hostAct(useBento ? 'knead' : 'wave', useBento ? 1800 : 1600, '');
  }

  function revealArrival(card) {
    var box = $('arrive');
    if (!box) return;
    var dest = destById(card.d);
    var nameEl = $('arrive-city');
    var tierEl = $('arrive-tier');
    if (nameEl) nameEl.textContent = dest.zh;
    if (tierEl) tierEl.textContent = rarityLabel(card.r);
    box.className = 'arrive ' + rarityOf(card.r).cls;
    box.hidden = false;
    setTimeout(function () {
      box.hidden = true;
    }, 2200);
  }

  function settleTrip(silent, boosted) {
    if (!store.trip) return null;
    var dest = destById(store.trip.dest);
    var lug = store.trip.lug || '';
    var wx = store.trip.weather || pickWeather(dest.id);
    var rare = pickRare(!!store.trip.bento);
    // 1.9.0：这趟便当的口味加成
    var bt = store.trip.bt || null;
    var bsum = bt ? bentoSumTags(Array.isArray(bt.tags) ? bt.tags : []) : null;
    // 1.8.0 天气影响稀有度与遇友
    var wxRare = { fog: 8, snow: 6, rain: 4, wind: 2 };
    var wxPal = { sun: 0.05, drizzle: -0.02, muggy: -0.03 };
    // 1.4.0：同一只同伴以前见过，重逢概率翻倍；1.6.0：带见面礼再加，老朋友更好开口，上限 40%
    var seen = Number(store.palCount && store.palCount[dest.pal]) || 0;
    var base = store.trip.bento ? 0.16 : 0.09;
    var palChance = seen > 0 ? base * 2 : base;
    var giftTry = store.trip.gift || '';
    if (giftTry) palChance += 0.14;
    if (giftTry && seen >= 3) palChance += 0.06;
    palChance += wxPal[wx] || 0;
    // 1.9.0 鲜口食材更容易交到朋友
    if (bsum && bsum.pal) palChance += bsum.pal;
    // 精神不好就不太想交朋友
    if (energyOf() < 30) palChance -= 0.1;
    if (store.trip.advice === 'polite') palChance += 0.04;
    palChance = Math.min(0.45, Math.max(0.02, palChance));
    var pal = Math.random() < palChance ? dest.pal : '';
    // 礼物只在真的遇上时才送出去
    var giftUsed = '';
    if (pal && giftTry && takeGift(giftTry)) {
      giftUsed = giftTry;
      store.given[giftUsed] = (Number(store.given[giftUsed]) || 0) + 1;
      store.stats.gifts = (Number(store.stats.gifts) || 0) + 1;
    }
    // 1.3.0 彩蛋：路上遇到的事、顺手捡的小物、出门时段；1.6.0：行李参与加权
    var egg = pickEgg(lug);
    var trinket = '';
    var trinketChance = lug === 'coins' ? 0.85 : 0.55;
    if (store.trip.treat) trinketChance = Math.min(0.9, trinketChance + 0.15);
    // 1.9.0 辣口食材更容易捡到小物
    if (bsum && bsum.trinket) trinketChance = Math.min(0.95, trinketChance + bsum.trinket);
    if (egg && egg.x) trinket = egg.x;
    else if (Math.random() < trinketChance) trinket = pickTrinket();
    // 回一句「带点好吃的」：手上已经有东西时再额外摸一件
    var extraTrinket = '';
    if (store.trip.treat && Math.random() < 0.5) {
      extraTrinket = pickTrinket();
      if (extraTrinket === trinket) extraTrinket = '';
    }
    var slot = isWet(wx) ? 'rain' : slotNow();
    if (egg && egg.pal && store.pals.indexOf(egg.pal) < 0) store.pals.push(egg.pal);
    if (egg && egg.pal) store.palCount[egg.pal] = (Number(store.palCount[egg.pal]) || 0) + 1;
    // 1.8.0 淋雨：带伞没事，不带伞得挨一下
    var drenched = isWet(wx) && lug !== 'umbrella' ? 1 : 0;
    var badEgg = !!(egg && (egg.k === 'lost' || egg.k === 'rain'));
    // 护身符：这趟碰上坏天气 / 坏事件时抵掉一次
    var charmUsed = 0;
    if (store.trip.charm && (drenched || badEgg) && Number(store.charm) > 0) {
      charmUsed = 1;
      store.charm = Math.max(0, Number(store.charm) - 1);
      drenched = 0;
    }
    // 1.4.0 节日 / 节气
    var fest = festivalToday();
    var card = {
      id: 'c' + Date.now() + Math.floor(Math.random() * 1000),
      d: dest.id,
      r: rare,
      t: Date.now(),
      g: dest.gift,
      p: pal,
      e: egg ? egg.k : '',
      x: trinket,
      w: slot,
      f: fest ? fest.n : '',
      fl: fest ? fest.l : '',
      lug: lug,
      gs: giftUsed,
      x2: extraTrinket,
      rg: '',
      lt: [],
      wx: wx, // 1.8.0 这趟的天气
      adv: store.trip.advice || '', // 1.8.0 出门前叮嘱的那一句
      wet: drenched, // 1.8.0 有没有挨淋
      ch: charmUsed, // 1.8.0 红绳有没有用掉
      bn: bt ? bentoRecipeOfTags(bt.tags || []) : '', // 1.9.0 这趟便当的菜谱
      bt2: bt ? (bt.tags || []) : [], // 1.9.0 这趟便当的口味明细
    };
    // 这次旅途里的来信归档进明信片
    for (var li = 0; li < store.letters.length; li++) {
      var le = store.letters[li];
      card.lt.push({ h: fmtClockHM(le.ts), x: le.txt, r: le.rep || '' });
      if (le.rep && !card.lr) card.lr = le.rep;
    }
    store.letters = [];
    // 老朋友会回礼：一件它家乡的小物
    if (pal && seen >= 3) {
      card.rg = pickTrinket();
      store.trinkets[card.rg] = (Number(store.trinkets[card.rg]) || 0) + 1;
    }
    store.cards.push(card);
    if (store.cards.length > MAX_CARDS) store.cards = store.cards.slice(store.cards.length - MAX_CARDS);
    if (trinket) store.trinkets[trinket] = (Number(store.trinkets[trinket]) || 0) + 1;
    if (extraTrinket) store.trinkets[extraTrinket] = (Number(store.trinkets[extraTrinket]) || 0) + 1;
    var c = cityOf(dest.id);
    c.count = (Number(c.count) || 0) + 1;
    c.last = card.t;
    c.rar[rare] = (Number(c.rar[rare]) || 0) + 1;
    if (!c.best || RARITY_KEYS.indexOf(rare) > RARITY_KEYS.indexOf(c.best)) c.best = rare;
    store.bag[dest.gift] = (Number(store.bag[dest.gift]) || 0) + 1;
    // 1.9.0 特产图鉴：第一次拿到这件特产记下日期
    if (!store.giftFirst) store.giftFirst = {};
    if (!store.giftFirst[dest.gift]) store.giftFirst[dest.gift] = card.t;
    if (pal && store.pals.indexOf(pal) < 0) store.pals.push(pal);
    if (pal) store.palCount[pal] = (Number(store.palCount[pal]) || 0) + 1;
    // 熟客：这一城从第 3 张起定格，旧卡片不再变
    card.reg = c.count >= 3 ? 1 : 0;
    // 1.8.0 精神与心情结算：出门按远近扣，吃得好、被叮嘱、遇到朋友会回来一些
    var cost = Math.round(18 + Math.min(14, dest.km / 220));
    if (card.wet) cost += bsum && bsum.dry ? 4 : 8; // 1.9.0 清口食材解湿气
    if (bsum && bsum.energy) cost -= bsum.energy; // 1.9.0 甜 / 清回一点精神
    cost = Math.max(2, cost);
    store.cat.energy = Math.max(0, Math.min(100, energyOf() - cost));
    if (store.trip && store.trip.bento) setMood(1);
    if (bsum && bsum.mood) setMood(bsum.mood);
    if (store.trip && store.trip.advice) setMood(1);
    if (card.wet) setMood(-1);
    if (rare === 'epic' || rare === 'legend') setMood(1);
    if (!store.cat.day) store.cat.day = todayIso();
    // 1.8.0 访客：遇到朋友了，它可能过阵子自己找上门
    if (pal) queueVisit(pal, dest, seen);
    store.trip = null;
    persist();
    render();
    updateDock(true);
    sfx.whoosh(false);
    sfx.chime(rare);
    if (!silent) {
      var palUp = pal && Number(store.palCount[pal]) === 3;
      if (palUp) hostAct('purr', 3000, 'purr');
      else if (rare === 'legend') hostAct('cheer', 3000, 'chime');
      else if (rare === 'epic') hostAct('cheer', 2000, 'chime');
      else hostAct('happy', 2000, '');
      var said = bridge.say({
        title: palUp ? (state.lang === 'zh' ? pal + ' 成了老朋友' : 'Old pal: ' + pal) : t().bubbleTitle,
        sub: palUp
          ? (state.lang === 'zh'
              ? fmt(t().palUpSub, { city: dest.zh, n: c.count })
              : 'Third trip together · card no.' + c.count + ' from ' + dest.en)
          : fmt(t().bubbleSub, { city: dest.zh, tier: rarityLabel(rare), n: c.count }),
        icon: palUp ? '🤝' : '✉️',
        actionLabel: t().bubbleAction,
        accent: palUp ? 'rose' : rare === 'legend' ? 'violet' : rare === 'epic' ? 'amber' : 'lime',
        ttlMs: 14000,
      });
      if (!said) petRemind(dest.zh + ' ' + t().gotCard);
      if (palUp) showToast(fmt(t().palUp, { name: pal }));
      else if (boosted) showToast(t().boostDone);
      revealArrival(card);
    }
    return card;
  }

  // ---------------- 1.8.0 访客上门 ----------------
  // 路上认识的朋友，回家后会自己找上门，蹲 12 小时，等你去跟它说句话
  var VISIT_MIN_GAP = 6 * 3600000;
  var VISIT_STAY = 12 * 3600000;

  var VISIT_LINES = [
    '{name}蹲在门口，尾巴绕在爪子上，看样子等了一会儿了。',
    '{name}从窗台跳下来，嘴里叼着个东西，放下才肯看你。',
    '{name}在门外叫了两声，很轻，怕吵到人。',
    '{name}带来一身外面的味道，蹲在垫子边上不走。',
    '{name}来得正好，它说自己顺路。',
  ];

  var VISIT_ACK = {
    water: '你给它添了碗水，它喝得很慢，喝完把爪子搭在碗边。',
    sit: '你陪着坐了一会儿，它把头靠过来，呼噜声一阵一阵的。',
    bye: '你说下次再来，它点点头，走两步又回头看了一眼。',
  };

  function queueVisit(pal, dest, seen) {
    if (!pal) return;
    if (store.visits.now) return; // 门口已经有一位了
    var chance = 0.35;
    if (Number(seen) >= 3) chance += 0.15;
    if (Number(store.given && store.given[dest.gift]) > 0) chance += 0.1;
    if (!dest.gift) chance -= 0.05;
    chance = Math.min(0.7, Math.max(0.15, chance));
    if (Math.random() >= chance) return;
    var at = Date.now() + VISIT_MIN_GAP + Math.random() * 8 * 3600000;
    store.visits.now = { pal: pal, city: dest.id, item: pickTrinket(), at: at, until: at + VISIT_STAY, dealt: 0 };
  }

  function visitActive() {
    var v = store.visits.now;
    if (!v) return null;
    var now = Date.now();
    if (now < v.at) return null;
    if (now > v.until) {
      if (!v.dealt) expireVisit(v);
      return null;
    }
    return v;
  }

  function visitPending() {
    var v = store.visits.now;
    if (!v || v.dealt) return null;
    return Date.now() < v.at ? v : null;
  }

  function expireVisit(v) {
    var le = v || store.visits.now;
    if (!le) return;
    store.visits.log.push({ pal: le.pal, city: le.city, item: le.item, at: le.at, ok: 0 });
    if (store.visits.log.length > 30) store.visits.log = store.visits.log.slice(-30);
    store.visits.now = null;
    persist();
  }

  function dealVisit(kind) {
    var v = visitActive();
    if (!v || v.dealt) return;
    v.dealt = 1;
    var got = '';
    if (kind !== 'bye') {
      got = v.item;
      store.trinkets[got] = (Number(store.trinkets[got]) || 0) + 1;
      setMood(1);
    }
    if (kind === 'sit') {
      store.palCount[v.pal] = (Number(store.palCount[v.pal]) || 0) + 1;
      setMood(1);
    }
    store.visits.log.push({ pal: v.pal, city: v.city, item: got, at: Date.now(), ok: 1, way: kind });
    if (store.visits.log.length > 30) store.visits.log = store.visits.log.slice(-30);
    store.visits.now = null;
    sfx.tick();
    hostAct(kind === 'sit' ? 'purr' : 'happy', 2000, kind === 'sit' ? 'purr' : '');
    showToast(VISIT_ACK[kind] + (got ? '（留下了' + got + '）' : ''));
    persist();
    render();
    updateDock(true);
  }

  function visitLine(v) {
    var tpl = VISIT_LINES[Math.floor(Math.random() * VISIT_LINES.length)];
    return fmt(tpl, { name: v.pal });
  }

  function renderVisit() {
    var box = $('visit');
    if (!box) return;
    // 猫不在家的时候，门口没有人（免得看着奇怪）
    var v = isAway() ? null : visitActive();
    if (!v) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    box.textContent = '';
    var row = document.createElement('div');
    row.className = 'visit-row';
    var face = document.createElement('span');
    face.className = 'visit-face';
    face.textContent = '🐾';
    var txt = document.createElement('span');
    txt.className = 'visit-txt';
    var oldPal = (Number(store.palCount[v.pal]) || 0) >= 3;
    txt.textContent = fmt(t().visitHere, { name: v.pal }) + (oldPal ? '（' + t().oldPal + '）' : '');
    txt.title = fmt(t().hintVisit, { name: v.pal });
    row.appendChild(face);
    row.appendChild(txt);
    box.appendChild(row);
    var acts = document.createElement('div');
    acts.className = 'visit-acts';
    var opts = [
      ['water', t().visitWater, t().hintVisitWater],
      ['sit', t().visitSit, t().hintVisitSit],
      ['bye', t().visitBye, t().hintVisitBye],
    ];
    for (var i = 0; i < opts.length; i++) {
      (function (o) {
        var b = document.createElement('button');
        b.className = 'chip' + (o[0] === 'sit' ? ' on' : '');
        b.textContent = o[1];
        b.title = o[2];
        b.addEventListener('click', function () {
          dealVisit(o[0]);
        });
        acts.appendChild(b);
      })(opts[i]);
    }
    box.appendChild(acts);
  }

  // ---------------- 1.8.0 小物上桌 ----------------
  function toggleDesk(name) {
    if (!name) return;
    store.desk = store.desk === name ? '' : name;
    sfx.tick();
    showToast(store.desk ? fmt(t().deskOn, { item: name }) : t().deskOff);
    persist();
    renderBag();
    updateDock(true);
  }

  function deskName() {
    if (!store.desk) return '';
    return store.desk.length > 12 ? store.desk.slice(0, 11) + '…' : store.desk;
  }

  function doBoost() {
    if (!isAway()) return false;
    var avail = availableTiles();
    var b = $('btn-boost');
    if (avail.tiles < 1) {
      if (b) {
        b.className = 'btn btn-boost shake';
        setTimeout(function () {
          if (b) b.className = 'btn btn-boost';
        }, 420);
      }
      showToast(t().boostShort);
      return false;
    }
    store.usedKeys = (Number(store.usedKeys) || 0) + KEYS_PER_TILE;
    store.stats.boostTiles = (Number(store.stats.boostTiles) || 0) + 1;
    store.trip.boostTiles = (Number(store.trip.boostTiles) || 0) + 1;
    store.trip.returnAt -= TILE_MINUTES * 60000;
    sfx.tick();
    hostAct('cheer', 1200, 'chime');
    var body = document.body;
    if (body) {
      body.classList.add('boosting');
      setTimeout(function () {
        body.classList.remove('boosting');
      }, 620);
    }
    if (store.trip.returnAt <= Date.now()) {
      store.trip.returnAt = Date.now();
      settleTrip(false, true);
    } else {
      render();
      updateDock(true);
    }
    persist();
    return true;
  }

  // ---------------- 明信片绘制 ----------------

  var CW = 600;
  var CH = 800;

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  // 1.6.0 小爪印（手写落款用）
  function drawPaw(ctx, cx, cy, r, color) {
    ctx.save();
    ctx.fillStyle = color || 'rgba(63, 85, 112, 0.75)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.42, r * 0.78, r * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
    var toes = [
      [-0.86, -0.52, 0.34],
      [-0.3, -0.98, 0.34],
      [0.32, -0.98, 0.34],
      [0.87, -0.5, 0.32],
    ];
    for (var i = 0; i < toes.length; i++) {
      ctx.beginPath();
      ctx.arc(cx + toes[i][0] * r, cy + toes[i][1] * r, r * toes[i][2], 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSkyline(ctx, dest, seed, x, y, w, h) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    var g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, dest.sky[0]);
    g.addColorStop(1, dest.sky[1]);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);

    ctx.globalAlpha = 0.9;
    ctx.fillStyle = 'rgba(255, 250, 235, 0.92)';
    ctx.beginPath();
    ctx.arc(x + w * 0.76, y + h * 0.2, h * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.beginPath();
    ctx.moveTo(x, y + h * 0.72);
    for (var px = x; px <= x + w; px += w / 10) {
      ctx.lineTo(px, y + h * 0.66 + Math.sin((px + (seed % 90)) / 46) * h * 0.05);
    }
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    ctx.fill();

    var baseY = y + h * 0.78;
    ctx.fillStyle = 'rgba(52, 44, 36, 0.42)';
    var step = w / 9;
    for (var i = 0; i < 8; i++) {
      var bh = h * (0.08 + pseudo(seed, i) * 0.2);
      ctx.fillRect(x + i * step + step * 0.16, baseY - bh, step * 0.62, bh);
    }
    ctx.fillStyle = 'rgba(38, 32, 26, 0.55)';
    ctx.fillRect(x, baseY, w, y + h - baseY);

    drawLandmark(ctx, dest.shape, x + w / 2, baseY, h, seed);
    ctx.restore();
  }

  function drawLandmark(ctx, shape, cx, by, h, seed) {
    ctx.save();
    ctx.fillStyle = 'rgba(38, 32, 26, 0.86)';
    var u = h / 100;
    if (shape === 'palace') {
      for (var i = 0; i < 3; i++) {
        var pw = (74 - i * 18) * u;
        var py = by - (14 + i * 16) * u;
        ctx.beginPath();
        ctx.moveTo(cx - pw / 2, py);
        ctx.lineTo(cx + pw / 2, py);
        ctx.lineTo(cx + pw / 2 - 7 * u, py - 11 * u);
        ctx.lineTo(cx - pw / 2 + 7 * u, py - 11 * u);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(cx - pw / 2 + 9 * u, py, pw - 18 * u, 12 * u);
      }
      ctx.fillRect(cx - 44 * u, by - 12 * u, 88 * u, 12 * u);
    } else if (shape === 'tower') {
      for (var j = 0; j < 3; j++) {
        var tw = (44 - j * 8) * u;
        var ty = by - (10 + j * 20) * u;
        ctx.fillRect(cx - tw / 2, ty - 16 * u, tw, 16 * u);
        ctx.beginPath();
        ctx.moveTo(cx - tw / 2 - 4 * u, ty - 16 * u);
        ctx.lineTo(cx + tw / 2 + 4 * u, ty - 16 * u);
        ctx.lineTo(cx, ty - 27 * u);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillRect(cx - 30 * u, by - 10 * u, 60 * u, 10 * u);
    } else if (shape === 'wall') {
      ctx.fillRect(cx - 62 * u, by - 30 * u, 124 * u, 30 * u);
      for (var k = 0; k < 6; k++) ctx.fillRect(cx - 62 * u + k * 21 * u, by - 39 * u, 11 * u, 9 * u);
      ctx.fillRect(cx - 14 * u, by - 60 * u, 28 * u, 30 * u);
      ctx.beginPath();
      ctx.moveTo(cx - 21 * u, by - 60 * u);
      ctx.lineTo(cx + 21 * u, by - 60 * u);
      ctx.lineTo(cx, by - 72 * u);
      ctx.closePath();
      ctx.fill();
    } else if (shape === 'bridge') {
      ctx.fillRect(cx - 78 * u, by - 11 * u, 156 * u, 6 * u);
      ctx.fillRect(cx - 44 * u, by - 46 * u, 5 * u, 35 * u);
      ctx.fillRect(cx + 39 * u, by - 46 * u, 5 * u, 35 * u);
      ctx.lineWidth = 3 * u;
      ctx.strokeStyle = ctx.fillStyle;
      ctx.beginPath();
      ctx.moveTo(cx - 78 * u, by - 11 * u);
      ctx.quadraticCurveTo(cx - 41 * u, by - 4 * u, cx - 41 * u, by - 46 * u);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 41 * u, by - 46 * u);
      ctx.quadraticCurveTo(cx, by - 2 * u, cx + 41 * u, by - 46 * u);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + 41 * u, by - 46 * u);
      ctx.quadraticCurveTo(cx + 76 * u, by - 4 * u, cx + 78 * u, by - 11 * u);
      ctx.stroke();
    } else if (shape === 'snow') {
      ctx.beginPath();
      ctx.moveTo(cx - 82 * u, by);
      ctx.lineTo(cx - 26 * u, by - 74 * u);
      ctx.lineTo(cx + 28 * u, by);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - 4 * u, by);
      ctx.lineTo(cx + 48 * u, by - 86 * u);
      ctx.lineTo(cx + 96 * u, by);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.beginPath();
      ctx.moveTo(cx + 30 * u, by - 56 * u);
      ctx.lineTo(cx + 48 * u, by - 86 * u);
      ctx.lineTo(cx + 66 * u, by - 56 * u);
      ctx.closePath();
      ctx.fill();
    } else if (shape === 'sea') {
      ctx.fillRect(cx - 96 * u, by - 4 * u, 192 * u, 4 * u);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      for (var s = 0; s < 4; s++) ctx.fillRect(cx - (60 + s * 16) * u, by + 6 * u + s * 7 * u, (120 + s * 30) * u, 2 * u);
      ctx.fillStyle = 'rgba(38, 32, 26, 0.86)';
      ctx.fillRect(cx - 46 * u, by - 30 * u, 5 * u, 26 * u);
      ctx.fillRect(cx + 41 * u, by - 30 * u, 5 * u, 26 * u);
    } else if (shape === 'plateau') {
      for (var p = 0; p < 3; p++) {
        var pwd = (86 - p * 24) * u;
        ctx.fillRect(cx - pwd / 2, by - (14 + p * 14) * u, pwd, 14 * u);
      }
      ctx.beginPath();
      ctx.moveTo(cx - 24 * u, by - 56 * u);
      ctx.lineTo(cx, by - 68 * u);
      ctx.lineTo(cx + 24 * u, by - 56 * u);
      ctx.closePath();
      ctx.fill();
    } else if (shape === 'water') {
      ctx.fillRect(cx - 96 * u, by - 3 * u, 192 * u, 3 * u);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      for (var w2 = 0; w2 < 4; w2++) ctx.fillRect(cx - (50 + w2 * 12) * u, by + 7 * u + w2 * 7 * u, (100 - w2 * 14) * u, 2 * u);
      ctx.fillStyle = 'rgba(38, 32, 26, 0.86)';
      ctx.beginPath();
      ctx.moveTo(cx - 40 * u, by - 14 * u);
      ctx.lineTo(cx + 14 * u, by - 14 * u);
      ctx.lineTo(cx + 14 * u, by - 34 * u);
      ctx.closePath();
      ctx.fill();
    } else {
      var hs = [0.5, 0.34, 0.66, 0.42, 0.56];
      for (var b = 0; b < hs.length; b++) {
        var bw = 24 * u;
        ctx.fillRect(cx - 62 * u + b * 26 * u, by - hs[b] * 60 * u, bw, hs[b] * 60 * u);
      }
      ctx.fillRect(cx - 1.5 * u, by - 78 * u, 3 * u, 20 * u);
    }
    ctx.restore();
  }

  function drawCatFallback(ctx, cx, feetY, size) {
    var s = size / 100;
    ctx.save();
    ctx.translate(cx, feetY);
    ctx.scale(s, s);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#d8ac7d';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(29, -12);
    ctx.quadraticCurveTo(58, -16, 47, -50);
    ctx.stroke();
    ctx.fillStyle = '#e9c39a';
    ctx.beginPath();
    ctx.moveTo(-30, 0);
    ctx.bezierCurveTo(-36, -44, -24, -64, 0, -64);
    ctx.bezierCurveTo(24, -64, 36, -44, 30, 0);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-26, -88);
    ctx.lineTo(-15, -112);
    ctx.lineTo(-3, -92);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(26, -88);
    ctx.lineTo(15, -112);
    ctx.lineTo(3, -92);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -74, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f3b9aa';
    ctx.beginPath();
    ctx.moveTo(-22, -91);
    ctx.lineTo(-15, -104);
    ctx.lineTo(-8, -92);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(22, -91);
    ctx.lineTo(15, -104);
    ctx.lineTo(8, -92);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3a2f26';
    ctx.beginPath();
    ctx.arc(-10, -78, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(10, -78, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d98b7d';
    ctx.beginPath();
    ctx.moveTo(-2.6, -68);
    ctx.lineTo(2.6, -68);
    ctx.lineTo(0, -65);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#c9a077';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -65);
    ctx.lineTo(0, -62);
    ctx.moveTo(0, -62);
    ctx.quadraticCurveTo(-5, -59, -8, -62);
    ctx.moveTo(0, -62);
    ctx.quadraticCurveTo(5, -59, 8, -62);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(120, 96, 60, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-13, -69);
    ctx.lineTo(-27, -72);
    ctx.moveTo(-13, -65);
    ctx.lineTo(-26, -64);
    ctx.moveTo(13, -69);
    ctx.lineTo(27, -72);
    ctx.moveTo(13, -65);
    ctx.lineTo(26, -64);
    ctx.stroke();
    ctx.restore();
  }

  function drawBorder(ctx, rarity) {
    var r = rarityOf(rarity);
    ctx.save();
    roundRect(ctx, 12, 12, CW - 24, CH - 24, 26);
    if (rarity === 'legend') {
      var g = ctx.createLinearGradient(12, 12, CW - 12, CH - 12);
      g.addColorStop(0, '#e8798b');
      g.addColorStop(0.35, '#a97cd6');
      g.addColorStop(0.7, '#62c6c0');
      g.addColorStop(1, '#e0b64a');
      ctx.strokeStyle = g;
      ctx.lineWidth = 18;
      ctx.stroke();
      roundRect(ctx, 26, 26, CW - 52, CH - 52, 20);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.lineWidth = 3;
      ctx.stroke();
    } else if (rarity === 'epic') {
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 16;
      ctx.stroke();
      roundRect(ctx, 28, 28, CW - 56, CH - 56, 20);
      ctx.strokeStyle = 'rgba(255, 240, 205, 0.9)';
      ctx.lineWidth = 3;
      ctx.stroke();
    } else if (rarity === 'rare') {
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 12;
      ctx.stroke();
    } else {
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 10;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawCard(canvas, card, w, h) {
    if (!canvas || !card) return;
    var dest = destById(card.d);
    var scale = w / CW;
    canvas.width = Math.round(CW * scale);
    canvas.height = Math.round(CH * scale);
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.scale(scale, scale);
    ctx.clearRect(0, 0, CW, CH);

    ctx.fillStyle = '#fdfaf3';
    ctx.fillRect(0, 0, CW, CH);

    var seed = hashOf(card.id + card.d);

    // 拍立得相框（轻微倾斜）
    ctx.save();
    ctx.translate(300, 330);
    ctx.rotate(-0.018);
    ctx.fillStyle = 'rgba(120, 96, 60, 0.14)';
    ctx.fillRect(-220, -248, 444, 470);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-224, -256, 444, 470);
    drawSkyline(ctx, dest, seed, -206, -238, 412, 384);

    if (state.catImg) {
      var iw = state.catImg.naturalWidth || state.catImg.width || 0;
      var ih = state.catImg.naturalHeight || state.catImg.height || 0;
      if (iw > 0 && ih > 0) {
        var fit = Math.min(300 / iw, 300 / ih);
        var dw = iw * fit;
        var dh = ih * fit;
        ctx.save();
        ctx.globalAlpha = 0.18;
        ctx.fillStyle = '#2a241d';
        ctx.beginPath();
        ctx.ellipse(0, 138, Math.min(120, dw * 0.42), 11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.drawImage(state.catImg, -dw / 2, 146 - dh, dw, dh);
      }
    } else {
      drawCatFallback(ctx, 0, 144, 210);
    }

    ctx.fillStyle = 'rgba(60, 52, 40, 0.72)';
    ctx.textAlign = 'left';
    ctx.font = '400 23px "PingFang SC", "Microsoft YaHei", sans-serif';
    var cityLabel = dest.zh + ' · ' + dest.en;
    if (ctx.measureText(cityLabel).width > 384) {
      ctx.font = '400 19px "PingFang SC", "Microsoft YaHei", sans-serif';
    }
    ctx.fillText(cityLabel, -206, 186);
    ctx.restore();

    // 城市名与日期
    ctx.textAlign = 'left';
    ctx.fillStyle = '#3d3226';
    ctx.font = '600 46px "PingFang SC", "Microsoft YaHei", serif';
    ctx.fillText(dest.zh, 56, 592);

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(120, 96, 60, 0.72)';
    ctx.font = '400 18px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(fmtDate(card.t), CW - 58, 566);

    // 见闻两行
    ctx.textAlign = 'left';
    ctx.font = '400 20px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillStyle = 'rgba(80, 68, 52, 0.92)';
    var lines = cardLines(card, dest);
    for (var i = 0; i < lines.length; i++) ctx.fillText(lines[i], 58, 620 + i * 26);

    // 1.6.0 猫自己写的一行字（歪着写，末尾一个爪印）
    var hand = handLine(card, dest);
    if (hand) {
      ctx.save();
      ctx.translate(58, 702);
      ctx.rotate(-0.022);
      ctx.fillStyle = '#3f5570';
      ctx.font = 'italic 23px "Kaiti SC", "KaiTi", "STKaiti", serif';
      ctx.textAlign = 'left';
      ctx.fillText(clipText(hand, 22), 0, 0);
      var hw = ctx.measureText(clipText(hand, 22)).width;
      drawPaw(ctx, hw + 22, -6, 11, 'rgba(63, 85, 112, 0.75)');
      ctx.restore();
    }

    // 1.6.0 带相机时，多一格随手拍的小照片
    if (card.lug === 'camera') {
      ctx.save();
      ctx.translate(404, 470);
      ctx.rotate(0.055);
      ctx.fillStyle = 'rgba(120, 96, 60, 0.18)';
      ctx.fillRect(-74, -52, 156, 112);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-78, -56, 156, 112);
      drawSkyline(ctx, dest, hashOf(card.id + 'shot'), -70, -48, 140, 78);
      ctx.fillStyle = 'rgba(70, 58, 44, 0.7)';
      ctx.font = '400 11px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(state.lang === 'zh' ? '随手拍' : 'snapshot', 0, 46);
      ctx.restore();
    }

    // 元信息
    ctx.font = '400 17px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillStyle = 'rgba(120, 96, 60, 0.85)';
    var meta = (state.lang === 'zh' ? '特产 ' : 'Gift ') + (card.g || t().none);
    if (card.p) {
      meta += (state.lang === 'zh' ? '  ·  同伴 ' : '  ·  with ') + card.p;
      if ((Number(store.palCount[card.p]) || 0) >= 3) meta += state.lang === 'zh' ? '（老朋友）' : ' (old pal)';
    }
    meta += '  ·  ' + dest.dir + ' ' + dest.km + 'km';
    ctx.fillText(meta, 58, 730);

    // 重复收集标记
    var cc = peekCity(card.d);
    if (cc.count > 1) {
      ctx.font = '400 15px "PingFang SC", "Microsoft YaHei", sans-serif';
      var tag = (state.lang === 'zh' ? '第 ' + cc.count + ' 张' : 'No. ' + cc.count) + ' · ' + dest.zh;
      var tw = ctx.measureText(tag).width + 28;
      ctx.fillStyle = '#fff5e5';
      roundRect(ctx, 56, 742, tw, 32, 16);
      ctx.fill();
      ctx.strokeStyle = '#dfb872';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#9a7420';
      ctx.fillText(tag, 70, 763);
    }

    // 1.7.0 老朋友标记：同行三次以上，卡片右下角盖一枚小章
    if (card.p && (Number(store.palCount[card.p]) || 0) >= 3) {
      ctx.font = '400 15px "PingFang SC", "Microsoft YaHei", sans-serif';
      var otag = (state.lang === 'zh' ? '老朋友 · ' : 'Old pal · ') + card.p;
      var ow = ctx.measureText(otag).width + 28;
      ctx.fillStyle = '#fdf0f2';
      roundRect(ctx, CW - 56 - ow, 742, ow, 32, 16);
      ctx.fill();
      ctx.strokeStyle = '#d98a9b';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#b2556b';
      ctx.textAlign = 'left';
      ctx.fillText(otag, CW - 56 - ow + 14, 763);
    }

    // 1.6.0 雨天的雨痕；1.8.0 按天气再画雪 / 雾 / 风
    var wxKey = wxOf(card);
    if (wxKey === 'rain' || wxKey === 'drizzle') {
      var drops = [
        [CW - 190, 300, 9],
        [CW - 158, 336, 6],
        [CW - 206, 358, 7],
        [CW - 176, 392, 5],
      ];
      for (var di = 0; di < drops.length; di++) {
        ctx.save();
        ctx.globalAlpha = 0.16;
        ctx.fillStyle = '#7d9ab5';
        ctx.beginPath();
        ctx.ellipse(drops[di][0], drops[di][1], drops[di][2], drops[di][2] * 1.5, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    if (wxKey === 'snow') {
      ctx.save();
      ctx.globalAlpha = 0.62;
      ctx.fillStyle = '#ffffff';
      for (var si = 0; si < 26; si++) {
        var sx = CW - 210 + ((si * 97) % 200);
        var sy = 250 + ((si * 61) % 190);
        ctx.beginPath();
        ctx.arc(sx, sy, si % 3 === 0 ? 3.4 : 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    if (wxKey === 'fog') {
      ctx.save();
      var fg = ctx.createLinearGradient(0, CH * 0.42, 0, CH * 0.72);
      fg.addColorStop(0, 'rgba(255,255,255,0)');
      fg.addColorStop(0.5, 'rgba(246,246,242,0.5)');
      fg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = fg;
      ctx.fillRect(0, CH * 0.42, CW, CH * 0.3);
      ctx.restore();
    }
    if (wxKey === 'wind') {
      ctx.save();
      ctx.strokeStyle = 'rgba(120,110,95,0.18)';
      ctx.lineWidth = 2;
      for (var wi = 0; wi < 3; wi++) {
        ctx.beginPath();
        ctx.moveTo(CW - 220 + wi * 14, 300 + wi * 26);
        ctx.quadraticCurveTo(CW - 150, 286 + wi * 26, CW - 96 + wi * 8, 306 + wi * 26);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 1.6.0 节日 / 节气的小方章
    if (card.f) {
      ctx.save();
      ctx.translate(84, 120);
      ctx.rotate(-0.07);
      ctx.font = '600 15px "PingFang SC", "Microsoft YaHei", sans-serif';
      var ftxt = clipText(card.f, 4);
      var fw = ctx.measureText(ftxt).width + 26;
      ctx.fillStyle = 'rgba(214, 90, 82, 0.14)';
      roundRect(ctx, -fw / 2, -17, fw, 34, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(198, 74, 68, 0.82)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = 'rgba(190, 66, 60, 0.92)';
      ctx.textAlign = 'center';
      ctx.fillText(ftxt, 0, 6);
      ctx.restore();
    }

    // 稀有度邮戳
    var rc = rarityOf(card.r);
    ctx.save();
    ctx.translate(CW - 92, 118);
    ctx.rotate(-0.16);
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(253, 248, 238, 0.92)';
    ctx.fill();
    ctx.strokeStyle = rc.color;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = rc.color;
    ctx.font = '600 19px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(rarityLabel(card.r), 0, 6);
    ctx.font = '400 10px "PingFang SC", sans-serif';
    ctx.fillText('KCS', 0, 24);
    ctx.restore();

    drawBorder(ctx, card.r);
    ctx.restore();
  }

  function cardLines(card, dest) {
    var zh = state.lang === 'zh';
    var sight = dest.sights[hashOf(card.id) % dest.sights.length] || dest.sights[0];
    // 1.8.0 天气写在第一句里，比时段更有画面
    var wxKey = wxOf(card);
    var slot = isWet(wxKey) ? SLOTS.rain : SLOTS[card.w] || SLOTS.morning;
    var wxHead = {
      sun: '太阳很好',
      cloud: '云压得很低',
      snow: '雪没停',
      fog: '雾很大',
      wind: '风一直吹',
      muggy: '热得发昏',
      drizzle: '雨丝很细',
      rain: '雨下了一下午',
    };
    var head;
    if (zh) {
      if (card.f) head = card.f + '，' + (wxHead[wxKey] || slot.zh) + '，在' + sight + '待了很久。';
      else head = (wxHead[wxKey] || slot.zh) + '，在' + sight + '待了很久。';
    } else head = 'Spent a long while at ' + sight + '.';

    // 第二行：给出去的礼物 > 路上的事 > 节日 / 节气 > 熟客 > 城市专属句 > 稀有度尾巴
    var mid = '';
    var egg = eggOf(card.e);
    if (zh && card.gs) mid = '遇上了' + (card.p ? palLabel(card.p) : '一只朋友') + '，把' + card.gs + '分它一点。';
    // 1.7.0：同伴第三次同行起，第二行换成老朋友的说法
    if (!mid && card.p && (Number(store.palCount[card.p]) || 0) >= 3) {
      mid = fmt(t().oldPalLine, { name: palLabel(card.p) });
    }
    if (!mid && egg) mid = zh ? egg.zh : '';
    if (!mid && zh && card.fl) mid = card.fl;
    if (!mid && zh && CITY_REGULAR[dest.id]) {
      var isReg = card.reg != null ? !!card.reg : String(cityOf(dest.id).count || 0) >= 3;
      if (isReg) mid = CITY_REGULAR[dest.id];
    }
    if (!mid && zh && CITY_EGG[dest.id]) mid = CITY_EGG[dest.id];
    if (!mid) {
      if (card.r === 'legend') mid = zh ? '今天的光只有这一次。' : 'Only-today light.';
      else if (card.r === 'epic') mid = zh ? '天色刚好，被它赶上了。' : 'Caught the perfect light.';
      else if (card.r === 'rare') mid = zh ? '比想象中安静一些。' : 'Quieter than expected.';
      else mid = zh ? '走走停停，也没做什么正事。' : 'It just wandered, doing nothing in particular.';
    }

    // 第三行：带回来的东西
    var tail;
    if (zh) {
      tail = '带回了' + dest.gift;
      if (card.x) tail += '，还有' + card.x;
      tail += '。';
    } else {
      tail = 'Brought back ' + dest.gift;
      if (card.x) tail += ' and ' + card.x;
      tail += '.';
    }
    if (card.p && !card.gs) {
      tail = zh ? '路上认识了' + palLabel(card.p) + '，' + tail : 'Met a ' + card.p + ', ' + tail;
    }
    return [clipText(head, 30), clipText(mid, 26), clipText(tail, 30)];
  }

  // 1.6.0 明信片背面那行猫自己写的字
  function handLine(card, dest) {
    if (card.f) return '今天是' + card.f + '，我记得。';
    if (card.p && (Number(store.palCount[card.p]) || 0) >= 3) return '和老朋友一起走了一段';
    if (card.rg) return '它给了我这个，收好';
    if (card.p) return '和' + palLabel(card.p) + '说好下次一起';
    if (card.lr === 'hurry') return '听你的，早点回';
    if (card.lr === 'treat') return '给你带了好吃的';
    if (card.lr === 'enjoy') return '再待一会儿就回去';
    if (card.wet) return '淋了点雨，但是没事';
    if (wxOf(card) === 'snow') return '雪落在毛上，没化';
    if (card.r === 'legend' || card.r === 'epic') return '这天的光，我记住了';
    if (dest && dest.zh) return '到' + dest.zh + '了，一切都好';
    return '';
  }

  // ---------------- 渲染 ----------------

  function renderStatus() {
    var away = isAway();
    var label = $('state-label');
    var clock = $('countdown');
    var clue = $('clue');
    var goBtn = $('btn-go');
    var bentoBtn = $('btn-go-bento');
    var boostBtn = $('btn-boost');
    var barWrap = $('bar-wrap');
    var energyWrap = $('energy-wrap');

    if (label) {
      label.textContent = away ? t().away : t().home;
      label.className = 'badge ' + (away ? 'is-away' : 'is-home');
    }

    // 2.0.0 天气角标只在路上显示：出门那一刻才定，出门前不预告
    var wxc = $('wx-chip');
    if (wxc) {
      var curWx = away && store.trip ? store.trip.weather : '';
      if (curWx && WEATHER[curWx]) {
        wxc.hidden = false;
        wxc.textContent = WEATHER[curWx].icon + ' ' + wxLabel(curWx);
        wxc.className = 'wx-chip wx-' + curWx;
        wxc.title = fmt(t().hintWx, { wx: wxLabel(curWx), city: destById(store.trip.dest).zh });
      } else {
        wxc.hidden = true;
      }
    }
    var mc = $('mood-chip');
    if (mc) {
      mc.textContent = moodFace();
      mc.className = 'mood-chip mood-' + (Number(store.cat.mood) || 0);
      mc.title = fmt(t().hintMood, { mood: moodLabel(), e: Math.round(energyOf()) });
    }

    if (away) {
      var dest = destById(store.trip.dest);
      if (clock) clock.textContent = fmtClock(tripRemainMs() / 1000);
      if (clue) clue.textContent = fmt(t().clue, { dir: dest.dir, km: dest.km });
      if (goBtn) goBtn.hidden = true;
      if (bentoBtn) bentoBtn.hidden = true;
      if (boostBtn) boostBtn.hidden = false;
      if (barWrap) barWrap.hidden = false;
      if (energyWrap) energyWrap.hidden = false;
      renderProgress();
      renderEnergy();
    } else {
      if (clock) clock.textContent = obtainedCount() + '/' + DEST.length;
      if (clue) clue.textContent = t().statPlaces;
      if (goBtn) {
        goBtn.hidden = false;
        setBtnSub(goBtn, t().go, t().subGo);
      }
      if (bentoBtn) {
        bentoBtn.hidden = store.bento <= 0;
        var packed = bentoPicks().length;
        setBtnSub(
          bentoBtn,
          t().goBento + '（' + store.bento + '）',
          packed ? fmt(t().subBentoN, { n: packed }) : t().subBento
        );
      }
      if (boostBtn) boostBtn.hidden = true;
      if (barWrap) barWrap.hidden = true;
      if (energyWrap) energyWrap.hidden = true;
    }
  }

  function renderProgress() {
    if (!store.trip) return;
    var p = tripProgress();
    var fill = $('bar-fill');
    var paw = $('paw');
    var pct = $('pct');
    var remain = $('remain');
    if (fill) fill.style.width = (p * 100).toFixed(1) + '%';
    if (paw) paw.style.left = 'calc(' + (p * 100).toFixed(1) + '% - 11px)';
    if (pct) pct.textContent = Math.round(p * 100) + '%';
    if (remain) remain.textContent = fmtMin(tripRemainMs() / 60000);
  }

  function renderEnergy() {
    var box = $('seg');
    var note = $('energy-note');
    var hint = $('energy-hint');
    if (!box) return;
    var avail = availableTiles();
    var needMin = tripRemainMs() / 60000;
    var needTiles = Math.max(1, Math.ceil(needMin / TILE_MINUTES));
    var lit = Math.min(MAX_TILES, Math.min(avail.tiles, needTiles));
    // 固定 10 格：只在数量不符时重建，避免每秒重排
    if (box.childElementCount !== MAX_TILES) {
      box.textContent = '';
      for (var k = 0; k < MAX_TILES; k++) box.appendChild(document.createElement('i'));
    }
    for (var i = 0; i < box.children.length; i++) {
      box.children[i].className = i < lit ? 'on' : '';
    }
    if (note) {
      note.textContent = lit > 0 ? fmt(t().energyCan, { n: lit, m: lit * TILE_MINUTES }) : t().energyNone;
      note.className = 'energy-note' + (lit > 0 ? ' is-ready' : '');
    }
    if (hint) {
      hint.textContent = fmt(t().energyHint, {
        keys: Number(state.todayKeys) || 0,
        used: Number(store.usedKeys) || 0,
      });
    }
  }

  function renderTabs() {
    var tabs = document.querySelectorAll('.tab');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].className = 'tab' + (tabs[i].getAttribute('data-tab') === state.tab ? ' on' : '');
    }
    var inbox = $('panel-inbox');
    var album = $('panel-album');
    var bag = $('panel-bag');
    if (inbox) inbox.hidden = state.tab !== 'inbox';
    if (album) album.hidden = state.tab !== 'album';
    if (bag) bag.hidden = state.tab !== 'bag';
    setText('tab-inbox-lbl', t().tabInbox);
    setText('tab-album-lbl', t().tabAlbum);
    setText('tab-bag-lbl', t().tabBag);
    setText('tab-inbox', String(store.cards.length));
    setText('tab-album', obtainedCount() + '/' + DEST.length);
    setText('tab-bag', String(Object.keys(store.bag).length));
  }

  // ---------------- 1.6.0 出门准备 / 途中来信 ----------------

  function prepChip(text, on, fn, tip, sub) {
    var b = document.createElement('button');
    b.className = 'chip' + (on ? ' on' : '');
    b.textContent = text;
    if (sub) {
      var s = document.createElement('i');
      s.className = 'chip-sub';
      s.textContent = sub;
      b.appendChild(s);
    }
    if (tip) b.title = tip;
    b.addEventListener('click', fn);
    return b;
  }

  function hint(el, text) {
    if (el && text) el.title = text;
  }

  function setBtnSub(btn, label, sub) {
    if (!btn) return;
    btn.textContent = label;
    if (!sub) return;
    var s = document.createElement('i');
    s.className = 'btn-sub';
    s.textContent = sub;
    btn.appendChild(s);
  }

  // 把每个按钮「点了会怎样」写进 title，鼠标停一下就看得见
  function applyHints() {
    hint($('btn-go'), t().hintGo);
    hint($('btn-go-bento'), t().hintBento);
    hint($('btn-boost'), t().hintBoost);
    hint($('btn-png'), t().hintExportNewest);
    hint($('toggle-bubble'), t().hintBubble);
    hint($('toggle-dock'), t().hintDock);
    hint($('toggle-letter'), t().hintLetter);
    hint($('toggle-sfx'), t().hintSfx);
    hint($('toggle-tips'), t().hintTips);
    hint($('btn-save-out'), t().hintSaveOut);
    hint($('btn-save-in'), t().hintSaveIn);
    hint($('btn-theme'), t().hintTheme);
    hint($('btn-detail-png'), t().hintSaveCard);
    hint($('btn-detail-copy'), t().hintCopyCard);
    hint($('prep-lug'), t().hintPrep);
    hint($('prep-gift'), t().hintPrep);
    hint($('prep-advice'), t().hintPrep);
    hint($('city-full'), t().hintLegend);
    hint($('lg-common'), t().hintLgCommon);
    hint($('lg-rare'), t().hintLgRare);
    hint($('lg-epic'), t().hintLgEpic);
    hint($('lg-legend'), t().hintLgLegend);
    hint($('btn-month'), t().hintMonth);
  }

  function renderTips() {
    var box = $('tips');
    if (!box) return;
    var show = !store.seenTips && !isAway() && state.tab === 'inbox';
    box.hidden = !show;
    if (!show) return;
    setText('tips-title', t().tipsTitle);
    setText('btn-tips-ok', t().tipsOk);
    var list = $('tips-list');
    if (!list) return;
    list.textContent = '';
    var lines = [t().tips1, t().tips2, t().tips3, t().tips4];
    for (var i = 0; i < lines.length; i++) {
      var li = document.createElement('li');
      li.textContent = lines[i];
      list.appendChild(li);
    }
  }

  function dismissTips() {
    store.seenTips = 1;
    persist();
    renderTips();
  }

  function openTips() {
    store.seenTips = 0;
    state.tab = 'inbox';
    persist();
    render();
  }

  function renderPrep() {
    var box = $('prep');
    if (!box) return;
    var away = isAway();
    box.hidden = away;
    if (away) return;
    // 1.9.1：默认只留「去哪儿 + 便当」，行李 / 见面礼 / 叮嘱收进「更多设置」
    var more = $('prep-more');
    var moreBtn = $('prep-more-btn');
    if (more) more.hidden = !state.moreOpen;
    if (moreBtn) moreBtn.textContent = state.moreOpen ? t().prepLess : t().prepMore;
    renderBentoRow();
    renderAdviceRow();
    var lugRow = $('prep-lug');
    var giftRow = $('prep-gift');
    if (lugRow) {
      lugRow.textContent = '';
      var l1 = document.createElement('span');
      l1.className = 'prep-lbl';
      l1.textContent = t().prepLug;
      lugRow.appendChild(l1);
      lugRow.appendChild(
        prepChip(t().prepNoLug, !store.luggage, function () {
          store.luggage = '';
          persist();
          renderPrep();
        })
      );
      for (var i = 0; i < LUGGAGE.length; i++) {
        (function (item) {
          lugRow.appendChild(
            prepChip(item.icon + ' ' + item.zh, store.luggage === item.k, function () {
              store.luggage = store.luggage === item.k ? '' : item.k;
              persist();
              sfx.tick();
              renderPrep();
            }, item.tip)
          );
        })(LUGGAGE[i]);
      }
    }
    if (giftRow) {
      giftRow.textContent = '';
      var l2 = document.createElement('span');
      l2.className = 'prep-lbl';
      l2.textContent = t().prepGift;
      giftRow.appendChild(l2);
      var list = giftCandidates();
      if (!list.length) {
        var none = document.createElement('span');
        none.className = 'prep-none';
        none.textContent = t().prepGiftEmpty;
        giftRow.appendChild(none);
      } else {
        giftRow.appendChild(
          prepChip(
            t().prepAuto,
            store.giftSel === 'auto',
            function () {
              store.giftSel = 'auto';
              persist();
              renderPrep();
            },
            t().prepAutoTip
          )
        );
        var top = list.slice(0, 4);
        for (var k = 0; k < top.length; k++) {
          (function (it) {
            giftRow.appendChild(
              prepChip(
                it.n + ' ×' + it.c,
                store.giftSel === it.n,
                function () {
                  store.giftSel = store.giftSel === it.n ? 'auto' : it.n;
                  persist();
                  sfx.tick();
                  renderPrep();
                },
                t().prepGiftTip
              )
            );
          })(top[k]);
        }
        giftRow.appendChild(
          prepChip(t().prepNoGift, store.giftSel === '', function () {
            store.giftSel = '';
            persist();
            renderPrep();
          })
        );
      }
    }
  }

  // 1.9.0 便当：三个格子装零食，装几件决定档位，口味再叠效果
  function renderBentoRow() {
    var row = $('prep-bento');
    if (!row) return;
    row.textContent = '';
    var pick = bentoPicks();
    var sum = bentoSum(pick);
    var key = bentoRecipeOf(pick);
    var rec = recipeByKey(key);
    var lbl = document.createElement('span');
    lbl.className = 'prep-lbl';
    lbl.textContent = t().prepBento;
    row.appendChild(lbl);

    var line1 = document.createElement('div');
    line1.className = 'bento-line';
    var slots = document.createElement('span');
    slots.className = 'bento-slots';
    for (var i = 0; i < 3; i++) {
      (function (idx) {
        var s = document.createElement('button');
        s.className = 'bento-slot' + (pick[idx] ? ' is-on' : '');
        s.textContent = pick[idx] || '＋';
        if (pick[idx]) {
          s.title = t().hintBentoSlot;
          s.addEventListener('click', function () {
            bentoRemove(pick[idx]);
          });
        } else {
          s.disabled = true;
        }
        slots.appendChild(s);
      })(i);
    }
    line1.appendChild(slots);
    var nm = document.createElement('span');
    nm.className = 'bento-name';
    nm.textContent = (state.lang === 'zh' ? rec.zh : rec.en) + (pick.length ? ' · ' + pick.length + t().bentoUnit : '');
    line1.appendChild(nm);
    var eff = document.createElement('span');
    eff.className = 'bento-eff';
    eff.textContent = bentoEffectsText(sum, pick.length);
    line1.appendChild(eff);
    row.appendChild(line1);

    var line2 = document.createElement('div');
    line2.className = 'bento-line';
    if (!state.bentoOpen) {
      // 默认不摆食材，省得一堆选项压过来
      var quiet = document.createElement('span');
      quiet.className = 'prep-none';
      quiet.textContent = t().bentoQuiet;
      line2.appendChild(quiet);
    } else {
    var chips = Object.keys(store.bag).filter(function (k) {
      return Number(store.bag[k]) > 0;
    });
    chips.sort(function (a, b) {
      return (Number(store.bag[b]) || 0) - (Number(store.bag[a]) || 0);
    });
    if (!chips.length) {
      var none = document.createElement('span');
      none.className = 'prep-none';
      none.textContent = t().bentoNoFood;
      line2.appendChild(none);
    } else {
      var top = chips.slice(0, 8);
      for (var c = 0; c < top.length; c++) {
        (function (name) {
          var used = 0;
          for (var q = 0; q < pick.length; q++) if (pick[q] === name) used++;
          var left = Number(store.bag[name]) - used;
          // 已经装完的就不再摆出来，除非本来就装在里面
          if (left <= 0 && used === 0) return;
          line2.appendChild(
            prepChip(
              TAG_ICON[tagOf(name)] + name + (left > 0 ? ' ×' + left : ''),
              used > 0,
              function () {
                bentoAdd(name);
              },
              t().hintBentoAdd
            )
          );
        })(top[c]);
      }
    }
    }
    row.appendChild(line2);

    var line3 = document.createElement('div');
    line3.className = 'bento-line bento-acts';
    line3.appendChild(
      prepChip(t().bentoRandomBtn, false, function () {
        bentoRandom();
      }, t().hintBentoRandom)
    );
    if (state.bentoOpen && store.bentoLast && store.bentoLast.length) {
      line3.appendChild(
        prepChip(t().bentoLastBtn, false, function () {
          bentoLast();
        }, t().hintBentoLast)
      );
    }
    line3.appendChild(
      prepChip(state.bentoOpen ? t().bentoPickHide : t().bentoPickBtn, state.bentoOpen, function () {
        state.bentoOpen = !state.bentoOpen;
        sfx.tick();
        renderPrep();
      }, t().hintBentoPick)
    );
    if (pick.length && state.bentoOpen) {
      line3.appendChild(
        prepChip(t().bentoClear, false, function () {
          bentoClear();
        })
      );
    }
    var boxes = document.createElement('span');
    boxes.className = 'bento-boxes';
    boxes.textContent = fmt(t().bentoBoxLeft, { n: store.bento });
    line3.appendChild(boxes);
    row.appendChild(line3);
  }

  function renderAdviceRow() {
    var row = $('prep-advice');
    if (!row) return;
    row.textContent = '';
    var lbl = document.createElement('span');
    lbl.className = 'prep-lbl';
    lbl.textContent = t().prepAdvice;
    row.appendChild(lbl);
    var list = [
      ['safe', t().advSafe, t().hintAdvSafe],
      ['polite', t().advPolite, t().hintAdvPolite],
      ['happy', t().advHappy, t().hintAdvHappy],
    ];
    for (var i = 0; i < list.length; i++) {
      (function (it) {
        row.appendChild(
          prepChip(it[1], store.advice === it[0], function () {
            store.advice = store.advice === it[0] ? '' : it[0];
            sfx.tick();
            persist();
            renderAdviceRow();
          }, it[2])
        );
      })(list[i]);
    }
    row.appendChild(
      prepChip(t().advNone, !store.advice, function () {
        store.advice = '';
        persist();
        renderAdviceRow();
      })
    );
    // 2.0.0：红绳原先挂在「去哪儿」行，那行砍掉后挪到叮嘱旁边
    if (Number(store.charm) > 0) {
      row.appendChild(
        prepChip(t().charmOn + '（' + store.charm + '）', true, function () {
          showToast(t().charmTip);
        }, t().hintCharm)
      );
    }
  }

  function renderLetterStrip() {
    var el = $('letter-strip');
    if (!el) return;
    var last = store.letters.length ? store.letters[store.letters.length - 1] : null;
    if (!last || !isAway()) {
      el.hidden = true;
      return;
    }
    el.hidden = false;
    el.className = 'letter-strip' + (last.rep ? ' is-replied' : '');
    el.textContent = '💬 ' + fmtClockHM(last.ts) + ' · ' + last.txt;
  }

  function renderLetters() {
    var wrap = $('inbox-body');
    if (!wrap) return;
    wrap.textContent = '';
    if (!store.letters.length) {
      var e = document.createElement('div');
      e.className = 'empty';
      e.textContent = isAway() ? t().letterEmptyAway : t().letterEmpty;
      wrap.appendChild(e);
      return;
    }
    var list = document.createElement('div');
    list.className = 'letters';
    var items = store.letters.slice().reverse();
    for (var i = 0; i < items.length; i++) {
      (function (le) {
        var row = document.createElement('div');
        row.className = 'letter' + (le.rep ? ' is-replied' : '');
        var top = document.createElement('div');
        top.className = 'letter-top';
        var time = document.createElement('b');
        time.textContent = fmtClockHM(le.ts);
        var city = document.createElement('span');
        city.textContent = isAway() ? t().letterOnRoad : destById(le.d).zh;
        top.appendChild(time);
        top.appendChild(city);
        row.appendChild(top);
        var txt = document.createElement('p');
        txt.className = 'letter-text';
        txt.textContent = le.txt;
        row.appendChild(txt);
        // 1.8.0 求助信：还没回就挂着一条倒计时，过期就记成「它自己解决了」
        if (le.k === 'help' && !le.rep && !le.missed && le.deadline) {
          var tag = document.createElement('div');
          tag.className = 'letter-tag is-help';
          var leftMin = Math.max(0, Math.round((le.deadline - Date.now()) / 60000));
          tag.textContent = leftMin > 0 ? fmt(t().helpWaiting, { min: leftMin }) : t().helpLate;
          row.appendChild(tag);
        }
        if (le.missed) {
          var tag2 = document.createElement('div');
          tag2.className = 'letter-tag is-missed';
          tag2.textContent = t().helpMissed;
          row.appendChild(tag2);
        }
        if (le.rep) {
          var rp = document.createElement('div');
          rp.className = 'letter-rep';
          for (var j = 0; j < LETTER_REPLIES.length; j++) {
            if (LETTER_REPLIES[j].k === le.rep) rp.textContent = LETTER_REPLIES[j].line;
          }
          row.appendChild(rp);
          var eff = document.createElement('div');
          eff.className = 'letter-eff';
          eff.textContent = '↳ ' + replyEffect(le.rep);
          row.appendChild(eff);
        } else if (isAway()) {
          var ask2 = document.createElement('div');
          ask2.className = 'letter-ask';
          ask2.textContent = le.k === 'help' ? t().letterAskHelp : t().letterAsk;
          row.appendChild(ask2);
          var acts2 = document.createElement('div');
          acts2.className = 'letter-acts';
          var pool2 = le.k === 'help' ? LETTER_REPLIES_HELP : LETTER_REPLIES;
          for (var k2 = 0; k2 < pool2.length; k2++) {
            (function (rp) {
              acts2.appendChild(
                prepChip(
                  rp.zh,
                  false,
                  function () {
                    replyLetter(le.id, rp.k);
                  },
                  rp.tip,
                  le.k === 'help' ? replyShortHelp(rp.k) : repShort(rp.k)
                )
              );
            })(pool2[k2]);
          }
          row.appendChild(acts2);
        }
        // 1.8.0 一直没回：它自己找个台阶下，不逼你
        if (!le.rep && le.k !== 'help' && !le.missed && Date.now() - le.ts > LETTER_CALM_MIN * 60000) {
          var calm = document.createElement('div');
          calm.className = 'letter-calm';
          calm.textContent = t().letterCalm;
          row.appendChild(calm);
        }
        list.appendChild(row);
      })(items[i]);
    }
    wrap.appendChild(list);
  }

  function syncInboxTabs() {
    var subs = document.querySelectorAll('#inbox-subtabs .subtab');
    for (var i = 0; i < subs.length; i++) {
      subs[i].className = 'subtab' + (subs[i].getAttribute('data-sub') === state.inboxTab ? ' on' : '');
    }
    setText('sub-cards', t().subCards);
    setText('sub-letters', t().subLetters + (store.letters.length ? ' ' + store.letters.length : ''));
    setText('asub-wall', t().asubWall);
    setText('asub-map', t().asubMap);
    setText('asub-dex', t().asubDex);
    setText('btn-mosaic', t().mosaicBtn);
    setText('btn-year', t().yearBtn);
  }

  function renderInbox() {
    var wrap = $('inbox-body');
    if (!wrap) return;
    syncInboxTabs();
    if (state.inboxTab === 'letters') {
      setText('inbox-sub', t().lettersSub);
      var pngBtn = $('btn-png');
      if (pngBtn) pngBtn.hidden = true;
      renderLetters();
      return;
    }
    var pngBtn2 = $('btn-png');
    if (pngBtn2) pngBtn2.hidden = false;
    wrap.textContent = '';
    setText('inbox-sub', t().inboxSub);
    if (!store.cards.length) {
      var g = document.createElement('div');
      g.className = 'empty-guide';
      var box = document.createElement('div');
      box.className = 'empty-box';
      box.textContent = '✉';
      g.appendChild(box);
      var p = document.createElement('p');
      p.textContent = t().guideTitle;
      g.appendChild(p);
      var steps = [
        [t().guide1k, t().guide1v],
        [t().guide2k, t().guide2v],
        [t().guide3k, t().guide3v],
      ];
      var list = document.createElement('div');
      list.className = 'guide';
      for (var s = 0; s < steps.length; s++) {
        var row = document.createElement('div');
        row.className = 'guide-row';
        var num = document.createElement('b');
        num.textContent = String(s + 1);
        var txt = document.createElement('span');
        var em = document.createElement('em');
        em.textContent = steps[s][0] + '：';
        txt.appendChild(em);
        txt.appendChild(document.createTextNode(steps[s][1]));
        row.appendChild(num);
        row.appendChild(txt);
        list.appendChild(row);
      }
      g.appendChild(list);
      var cta = document.createElement('button');
      cta.className = 'cta';
      cta.textContent = t().guideGo;
      cta.addEventListener('click', function () {
        goOut(false);
      });
      g.appendChild(cta);
      wrap.appendChild(g);
      return;
    }
    var mail = document.createElement('div');
    mail.className = 'mail';
    var items = store.cards.slice(-12).reverse();
    for (var i = 0; i < items.length; i++) {
      (function (card) {
        var dest = destById(card.d);
        var row = document.createElement('div');
        row.className = 'mail-item ' + rarityOf(card.r).cls;
        var cv = document.createElement('canvas');
        cv.width = 78;
        cv.height = 104;
        row.appendChild(cv);
        var meta = document.createElement('div');
        meta.className = 'mail-meta';
        var city = document.createElement('div');
        city.className = 'mail-city';
        city.textContent = dest.zh + ' · ' + rarityLabel(card.r);
        var line = document.createElement('div');
        line.className = 'mail-line';
        line.textContent = cardLines(card, dest).join(' ');
        var date = document.createElement('div');
        date.className = 'mail-date';
        date.textContent = fmtDate(card.t) + ' · ' + card.g;
        meta.appendChild(city);
        meta.appendChild(line);
        meta.appendChild(date);
        row.appendChild(meta);
        if (i === 0 && Date.now() - card.t < 1000 * 60 * 60 * 6) {
          var tag = document.createElement('span');
          tag.className = 'mail-new';
          tag.textContent = 'NEW';
          tag.title = t().hintNew;
          row.appendChild(tag);
        }
        row.addEventListener('click', function () {
          openDetail(card);
        });
        mail.appendChild(row);
        drawCard(cv, card, 78, 104);
      })(items[i]);
    }
    wrap.appendChild(mail);
  }

  function fullHouseCount() {
    var n = 0;
    Object.keys(store.city).forEach(function (k) {
      var c = store.city[k] || {};
      var got = 0;
      for (var i = 0; i < RARITY_KEYS.length; i++) if (c.rar && c.rar[RARITY_KEYS[i]]) got++;
      if (got >= 4) n++;
    });
    return n;
  }

  // 1.7.0：相册改为「收藏墙」——按地区分栏，格子带星级与到访次数
  function renderAlbum() {
    var wrap = $('album-body');
    if (!wrap) return;
    wrap.textContent = '';
    var can = obtainedCount();
    var ms = monthStats();
    var tab = state.albumTab;
    var isDex = tab === 'dex';
    var isMap = tab === 'map';
    var subWall = $('asub-wall');
    var subDex = $('asub-dex');
    var subMap = $('asub-map');
    if (subWall) subWall.className = 'subtab' + (tab === 'wall' ? ' on' : '');
    if (subDex) subDex.className = 'subtab' + (isDex ? ' on' : '');
    if (subMap) subMap.className = 'subtab' + (isMap ? ' on' : '');
    var wallBar = $('wall-bar');
    var wallLg = $('wall-legend');
    var acts = $('album-acts');
    var mapWrap = $('map-wrap');
    if (wallBar) wallBar.hidden = tab !== 'wall';
    if (wallLg) wallLg.hidden = tab !== 'wall';
    if (acts) acts.hidden = tab !== 'wall';
    if (mapWrap) mapWrap.hidden = !isMap;
    if (isDex) {
      renderDex(wrap);
      return;
    }
    if (isMap) {
      setText('album-sub', fmt(t().mapSub, { a: can, b: DEST.length }));
      drawMapWall();
      return;
    }
    setText('album-sub', fmt(t().albumSub, { a: can, b: DEST.length, c: fullHouseCount() }));

    // 顶部一行总览 + 三个筛选
    var sum = $('wall-sum');
    if (sum) sum.textContent = fmt(t().wallSum, { a: can, b: DEST.length, c: fullHouseCount(), m: ms.trips });
    var filters = $('wall-filters');
    if (filters) {
      filters.textContent = '';
      var defs = [
        { k: 'all', label: t().wallFilterAll, tip: t().hintWallAll },
        { k: 'got', label: t().wallFilterGot, tip: t().hintWallGot },
        { k: 'todo', label: t().wallFilterTodo, tip: t().hintWallTodo },
      ];
      for (var fi = 0; fi < defs.length; fi++) {
        (function (d) {
          var b = document.createElement('button');
          b.className = 'wfchip' + (state.wallFilter === d.k ? ' on' : '');
          b.textContent = d.label;
          b.title = d.tip;
          b.addEventListener('click', function () {
            state.wallFilter = d.k;
            sfx.tick();
            renderAlbum();
            persist();
          });
          filters.appendChild(b);
        })(defs[fi]);
      }
    }

    for (var ri = 0; ri < REGIONS.length; ri++) {
      (function (reg) {
        var got = regionGot(reg);
        var ids = reg.ids.slice().filter(function (id) {
          var n = peekCity(id).count || 0;
          if (state.wallFilter === 'got') return n > 0;
          if (state.wallFilter === 'todo') return n === 0;
          return true;
        });
        if (!ids.length) return;
        var sec = document.createElement('section');
        sec.className = 'region';
        var head = document.createElement('div');
        head.className = 'region-head';
        var name = document.createElement('b');
        name.textContent = regionLabel(reg);
        var tags = document.createElement('span');
        tags.className = 'region-tags';
        tags.textContent = fmt(t().wallRegion, { a: got, b: reg.ids.length });
        var full = regionFull(reg);
        if (full > 0) {
          var ftag = document.createElement('i');
          ftag.className = 'region-full';
          ftag.textContent = '★ ' + full;
          tags.appendChild(ftag);
        }
        head.appendChild(name);
        head.appendChild(tags);
        sec.appendChild(head);

        var grid = document.createElement('div');
        grid.className = 'album';
        for (var i = 0; i < ids.length; i++) {
          (function (id) {
            var dest = destById(id);
            var c = peekCity(id);
            var cell = document.createElement('div');
            cell.className = 'album-cell';
            if (c.count > 0) {
              var card = bestCardOf(id);
              cell.className += ' ' + rarityOf(card.r).cls;
              var cv = document.createElement('canvas');
              cv.width = 78;
              cv.height = 104;
              cell.appendChild(cv);
              drawCard(cv, card, 78, 104);
              var badge = document.createElement('i');
              badge.className = 'album-count';
              badge.textContent = '×' + c.count;
              cell.appendChild(badge);
            } else {
              var ph = document.createElement('div');
              ph.className = 'locked';
              ph.textContent = '?';
              cell.title = t().locked;
              cell.appendChild(ph);
            }
            var nameEl = document.createElement('div');
            nameEl.className = 'album-name' + (c.count > 0 ? '' : ' is-locked');
            nameEl.textContent = dest.zh;
            cell.appendChild(nameEl);
            var stars = document.createElement('div');
            stars.className = 'album-stars' + (c.count > 0 ? ' is-got' : '');
            if (c.count > 0) {
              stars.textContent = starRow(c.best);
              stars.title = fmt(t().wallStars, { n: STAR_OF[c.best] || 1 });
              cell.appendChild(stars);
            }
            cell.addEventListener('click', function () {
              openCity(dest);
            });
            grid.appendChild(cell);
          })(ids[i]);
        }
        sec.appendChild(grid);
        wrap.appendChild(sec);
      })(REGIONS[ri]);
    }
    if (!wrap.children.length) {
      var empty = document.createElement('div');
      empty.className = 'wall-empty';
      empty.textContent = t().wallEmpty;
      wrap.appendChild(empty);
    }
  }

  // 1.9.0 特产图鉴：34 城各一件特产，认全了就是一整册
  function giftKnown(dest) {
    return Number(store.bag[dest.gift]) > 0 || Number(store.giftFirst && store.giftFirst[dest.gift]) > 0;
  }

  function dexCount() {
    var n = 0;
    for (var i = 0; i < DEST.length; i++) if (giftKnown(DEST[i])) n++;
    return n;
  }

  // ---------------- 2.0.0 地图墙 ----------------
  // 每座城只记了「方位 + 公里」，用极坐标还原成一张围着家的地图：
  // 猫不知道自己在地图上的精确位置，它只知道「往西南，约 1200 公里」。
  var DIR_DEG = { 北: -90, 西北: -135, 西: 180, 西南: 135, 南: 90, 东南: 45 };
  var MAP_MAX_KM = 4000;

  function dirDeg(dir) {
    var d = DIR_DEG[dir];
    return d == null ? -90 : d;
  }

  // km → 半径：开方压缩，近处才拉得开
  function mapRadius(km) {
    var r = Math.sqrt(Math.max(0, km) / MAP_MAX_KM);
    return r;
  }

  function mapPoints(W, H) {
    var cx = W / 2;
    var cy = H / 2 + 6;
    var R = Math.min(W, H) / 2 - 46;
    var pts = [];
    for (var i = 0; i < DEST.length; i++) {
      var d = DEST[i];
      var ang = (dirDeg(d.dir) * Math.PI) / 180;
      var rad = R * mapRadius(d.km);
      pts.push({
        id: d.id,
        dest: d,
        x: cx + Math.cos(ang) * rad,
        y: cy + Math.sin(ang) * rad,
        r: rad,
      });
    }
    // 同一方位、距离相近的城会叠在一起：按角度微推出一点扇形错位
    var groups = {};
    for (var j = 0; j < pts.length; j++) {
      var key = pts[j].dest.dir + '|' + Math.round(pts[j].dest.km / 300);
      groups[key] = (groups[key] || 0) + 1;
      pts[j].slot = groups[key] - 1;
    }
    for (var k = 0; k < pts.length; k++) {
      var same = 0;
      var idx = 0;
      for (var m = 0; m < pts.length; m++) {
        var kk = pts[m].dest.dir + '|' + Math.round(pts[m].dest.km / 300);
        var kk2 = pts[k].dest.dir + '|' + Math.round(pts[k].dest.km / 300);
        if (kk === kk2) {
          if (m < k) idx++;
          same++;
        }
      }
      if (same > 1) {
        var ang0 = (dirDeg(pts[k].dest.dir) * Math.PI) / 180;
        var spread = 0.16 * (idx - (same - 1) / 2);
        pts[k].x = cx + Math.cos(ang0 + spread) * pts[k].r;
        pts[k].y = cy + Math.sin(ang0 + spread) * pts[k].r;
      }
    }
    return { pts: pts, cx: cx, cy: cy, R: R };
  }

  function drawMapWall() {
    var cv = $('map-canvas');
    if (!cv) return;
    var W = 520;
    var H = 520;
    if (cv.width !== W) cv.width = W;
    if (cv.height !== H) cv.height = H;
    var ctx = cv.getContext('2d');
    if (!ctx) return;
    var night = state.theme === 'night';
    var paper = night ? '#221f1b' : '#fdfaf3';
    var ink = night ? 'rgba(238, 228, 210, 0.9)' : 'rgba(80, 68, 52, 0.9)';
    var faint = night ? 'rgba(238, 228, 210, 0.16)' : 'rgba(120, 96, 60, 0.18)';

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, W, H);

    var g = mapPoints(W, H);
    var cx = g.cx;
    var cy = g.cy;
    var R = g.R;

    // 参考圈：1000 / 2000 / 3000 公里
    var steps = [1000, 2000, 3000];
    ctx.save();
    for (var s = 0; s < steps.length; s++) {
      var rr = R * mapRadius(steps[s]);
      ctx.beginPath();
      ctx.setLineDash([3, 5]);
      ctx.strokeStyle = faint;
      ctx.lineWidth = 1;
      ctx.arc(cx, cy, rr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = faint;
      ctx.font = '10px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'left';
      // 沿东北 45° 摆在圈上，三个标签不会叠成一列
      var la = -Math.PI / 4;
      ctx.fillText(
        steps[s] + (state.lang === 'zh' ? ' 公里' : ' km'),
        cx + Math.cos(la) * rr + 4,
        cy + Math.sin(la) * rr - 2
      );
    }
    // 六个方位射线
    var dirs = ['北', '西北', '西', '西南', '南', '东南'];
    var dirNames = {
      北: ['北', 'N'],
      西北: ['西北', 'NW'],
      西: ['西', 'W'],
      西南: ['西南', 'SW'],
      南: ['南', 'S'],
      东南: ['东南', 'SE'],
    };
    for (var di = 0; di < dirs.length; di++) {
      var a = (dirDeg(dirs[di]) * Math.PI) / 180;
      ctx.beginPath();
      ctx.strokeStyle = faint;
      ctx.lineWidth = 1;
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
      ctx.stroke();
      ctx.fillStyle = night ? 'rgba(238, 228, 210, 0.5)' : 'rgba(120, 96, 60, 0.5)';
      ctx.font = '11px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(dirNames[dirs[di]][state.lang === 'zh' ? 0 : 1], cx + Math.cos(a) * (R + 18), cy + Math.sin(a) * (R + 18) + 4);
    }
    ctx.restore();

    // 家
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = night ? '#d8c8a8' : '#c9a877';
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.55;
    drawPaw(ctx, cx, cy + 2, 12, night ? 'rgba(216, 200, 168, 0.9)' : 'rgba(170, 132, 82, 0.9)');
    ctx.restore();

    // 城市点
    var placed = [];
    for (var i = 0; i < g.pts.length; i++) {
      var p = g.pts[i];
      var c = peekCity(p.id);
      var got = c.count > 0;
      if (got) {
        var rc = rarityOf(c.best || 'common');
        ctx.beginPath();
        ctx.fillStyle = rc.color;
        ctx.globalAlpha = 0.92;
        ctx.arc(p.x, p.y, 4.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.18;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else {
        ctx.beginPath();
        ctx.strokeStyle = night ? 'rgba(238, 228, 210, 0.42)' : 'rgba(120, 96, 60, 0.42)';
        ctx.lineWidth = 1;
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.stroke();
      }
      // 只给去过的地方写字，没去过留白
      if (got) {
        var label = state.lang === 'zh' ? p.dest.zh : p.dest.en;
        ctx.font = '10px "PingFang SC", "Microsoft YaHei", sans-serif';
        var tw = ctx.measureText(label).width;
        var lx = p.x + 7;
        var ly = p.y + 4;
        // 贴着家的点（杭州、上海这类）把字放到点下方，免得压住中心的爪印
        var nearHome = Math.sqrt((p.x - cx) * (p.x - cx) + (p.y - cy) * (p.y - cy)) < 26;
        if (nearHome) {
          lx = p.x - tw / 2;
          ly = p.y + 18;
        }
        if (lx + tw > W - 8) lx = p.x - 7 - tw;
        if (lx < 6) lx = 6;
        var box = { x: lx - 2, y: ly - 10, w: tw + 4, h: 13 };
        var clash = false;
        for (var q = 0; q < placed.length; q++) {
          var o = placed[q];
          if (box.x < o.x + o.w && box.x + box.w > o.x && box.y < o.y + o.h && box.y + box.h > o.y) {
            clash = true;
            break;
          }
        }
        if (!clash) {
          placed.push(box);
          ctx.fillStyle = ink;
          ctx.textAlign = 'left';
          ctx.fillText(label, lx, ly);
        }
      }
      p.hit = 11;
    }
    // 已去过的位置留给点击
    state.mapPts = g.pts;

    // 图例
    var lg = $('map-legend');
    if (lg) {
      lg.textContent = '';
      var items = [
        { cls: 'is-home', txt: t().mapHome },
        { cls: 'is-got', txt: t().mapGot },
        { cls: 'is-todo', txt: t().mapTodo },
      ];
      for (var li = 0; li < items.length; li++) {
        var sp = document.createElement('span');
        sp.className = 'mlg ' + items[li].cls;
        sp.textContent = items[li].txt;
        lg.appendChild(sp);
      }
      var tip = document.createElement('i');
      tip.className = 'mlg-note';
      tip.textContent = t().mapNote;
      lg.appendChild(tip);
    }
  }

  function onMapClick(ev) {
    var cv = $('map-canvas');
    if (!cv || !state.mapPts) return;
    var rect = cv.getBoundingClientRect();
    var px = ((ev.clientX - rect.left) / rect.width) * cv.width;
    var py = ((ev.clientY - rect.top) / rect.height) * cv.height;
    var best = null;
    var bestD = 999;
    for (var i = 0; i < state.mapPts.length; i++) {
      var p = state.mapPts[i];
      var dd = Math.sqrt((p.x - px) * (p.x - px) + (p.y - py) * (p.y - py));
      if (dd < bestD) {
        bestD = dd;
        best = p;
      }
    }
    if (best && bestD <= 16) {
      sfx.tick();
      openCity(best.dest);
    }
  }

  // ---------------- 2.0.0 明信片合辑 / 年度回顾 ----------------

  function saveCanvasPng(cv, name, okMsg) {
    var api = window.KuroSkill;
    if (!api || !api.image || typeof api.image.savePng !== 'function') {
      showToast(t().fail);
      return;
    }
    try {
      api.image
        .savePng(cv.toDataURL('image/png'), name)
        .then(function () {
          showToast(okMsg || t().saved);
        })
        .catch(function () {
          showToast(t().fail);
        });
    } catch (e) {
      showToast(t().fail);
    }
  }

  // 每城挑一张最好的，再按稀有度和时间排，取前九张拼成一页
  function mosaicCards(n) {
    var picked = [];
    for (var i = 0; i < DEST.length; i++) {
      var c = peekCity(DEST[i].id);
      if (c.count > 0) picked.push(bestCardOf(DEST[i].id));
    }
    picked.sort(function (a, b) {
      var ra = RARITY_KEYS.indexOf(a.r);
      var rb = RARITY_KEYS.indexOf(b.r);
      if (ra !== rb) return rb - ra;
      return (b.t || 0) - (a.t || 0);
    });
    return picked.slice(0, n || 9);
  }

  function drawMosaic(canvas, cards) {
    if (!canvas) return;
    var cols = 3;
    var rows = Math.max(1, Math.ceil(cards.length / cols));
    var cw = 300;
    var ch = 400;
    var gap = 18;
    var pad = 44;
    var head = 108;
    var W = pad * 2 + cw * cols + gap * (cols - 1);
    var H = head + ch * rows + gap * (rows - 1) + 76;
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    var night = false;
    ctx.fillStyle = '#fdfaf3';
    ctx.fillRect(0, 0, W, H);
    var g = ctx.createLinearGradient(0, 0, 0, 260);
    g.addColorStop(0, 'rgba(246, 239, 225, 1)');
    g.addColorStop(1, 'rgba(253, 250, 243, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, 260);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#3d3226';
    ctx.font = '600 40px "PingFang SC", "Microsoft YaHei", serif';
    ctx.fillText(t().mosaicTitle, pad, 74);
    ctx.fillStyle = 'rgba(120, 96, 60, 0.8)';
    ctx.font = '400 20px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(fmt(t().mosaicSub, { n: cards.length, a: obtainedCount(), b: DEST.length }), pad, 104);

    for (var i = 0; i < cards.length; i++) {
      var col = i % cols;
      var row = Math.floor(i / cols);
      var x = pad + col * (cw + gap);
      var y = head + row * (ch + gap);
      var tmp = document.createElement('canvas');
      tmp.width = cw;
      tmp.height = ch;
      drawCard(tmp, cards[i], cw, ch);
      ctx.drawImage(tmp, x, y);
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(120, 96, 60, 0.6)';
    ctx.font = '400 16px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(t().mosaicFoot, pad, H - 40);
    ctx.textAlign = 'right';
    ctx.fillText(monthLabel(Date.now()), W - pad, H - 40);
    drawPaw(ctx, W - pad + 6, H - 62, 14, 'rgba(200, 160, 110, 0.5)');
  }

  function exportMosaic() {
    var cards = mosaicCards(9);
    if (!cards.length) {
      showToast(t().monthEmpty);
      return;
    }
    var cv = document.createElement('canvas');
    drawMosaic(cv, cards);
    saveCanvasPng(cv, 'kurocat-travel-mosaic-' + Date.now() + '.png', t().mosaicSaved);
  }

  // 每一年的账：这一年的卡片重新算一遍
  function yearStats(year) {
    var y = year || new Date().getFullYear();
    var ys = {
      year: y,
      trips: 0,
      cityCount: 0,
      km: 0,
      rar: { common: 0, rare: 0, epic: 0, legend: 0 },
      pals: {},
      gifts: {},
      weather: {},
      cities: {},
      fest: 0,
      best: '',
      far: null,
      cards: [],
    };
    for (var i = 0; i < store.cards.length; i++) {
      var c = store.cards[i];
      var d = new Date(Number(c.t) || 0);
      if (d.getFullYear() !== y) continue;
      ys.cards.push(c);
      ys.trips += 1;
      var dest = destById(c.d);
      if (!ys.cities[c.d]) {
        ys.cities[c.d] = 0;
        ys.cityCount += 1;
        ys.km += Number(dest.km) || 0;
      }
      ys.cities[c.d] += 1;
      ys.rar[c.r] = (ys.rar[c.r] || 0) + 1;
      if (!ys.best || RARITY_KEYS.indexOf(c.r) > RARITY_KEYS.indexOf(ys.best)) ys.best = c.r;
      if (!ys.far || (Number(dest.km) || 0) > (Number(destById(ys.far).km) || 0)) ys.far = c.d;
      if (c.p) ys.pals[c.p] = (ys.pals[c.p] || 0) + 1;
      if (c.g) ys.gifts[c.g] = (ys.gifts[c.g] || 0) + 1;
      if (c.wx) ys.weather[c.wx] = (ys.weather[c.wx] || 0) + 1;
      if (c.f) ys.fest += 1;
    }
    ys.top = topKeys(ys.cities, 1)[0] || '';
    ys.topWx = topKeys(ys.weather, 1)[0] || '';
    return ys;
  }

  function drawYear(canvas, ys) {
    if (!canvas || !ys) return;
    var W = 720;
    var font = function (w, s, fam) {
      return w + ' ' + s + 'px "PingFang SC", "Microsoft YaHei", ' + (fam || 'sans-serif');
    };

    // 先把要写的几行备好，画布高度按行数算，免得内容压到页脚
    var rows = [];
    if (ys.best) rows.push([t().monthRare, rarityLabel(ys.best)]);
    if (ys.top) rows.push([t().monthTop, destById(ys.top).zh + ' ×' + ys.cities[ys.top]]);
    if (ys.far) rows.push([t().yearFar, destById(ys.far).zh + ' · ' + destById(ys.far).km + (state.lang === 'zh' ? ' 公里' : ' km')]);
    if (ys.topWx && WEATHER[ys.topWx]) rows.push([t().yearWx, WEATHER[ys.topWx].icon + ' ' + wxLabel(ys.topWx)]);
    var pals = topKeys(ys.pals, 4);
    if (pals.length) rows.push([t().monthPal, pals.join('、')]);
    var gifts = topKeys(ys.gifts, 4);
    if (gifts.length) rows.push([t().monthGift, gifts.join('、')]);
    if (ys.fest) rows.push([t().yearFest, String(ys.fest)]);

    var rowsY = 660;
    var rowH = 68;
    var rarY = rowsY + rows.length * rowH + 16;
    var H = Math.max(1300, rarY + 4 * 52 + 118);

    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#fdfaf3';
    ctx.fillRect(0, 0, W, H);
    var g = ctx.createLinearGradient(0, 0, 0, 360);
    g.addColorStop(0, 'rgba(243, 233, 214, 1)');
    g.addColorStop(1, 'rgba(253, 250, 243, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, 360);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#3d3226';
    ctx.font = font(600, 46, 'serif');
    ctx.fillText(fmt(t().yearTitle, { y: ys.year }), 56, 112);
    ctx.fillStyle = 'rgba(120, 96, 60, 0.82)';
    ctx.font = font(400, 21);
    ctx.fillText(fmt(t().yearSub, { n: ys.trips, c: ys.cityCount }), 56, 152);

    var blocks = [
      { v: String(ys.trips), l: t().monthTrips },
      { v: String(ys.cityCount), l: t().monthCities },
      { v: String(ys.km), l: t().monthKm },
    ];
    for (var i = 0; i < blocks.length; i++) {
      var bx = 56 + i * 214;
      ctx.fillStyle = '#3d3226';
      ctx.font = font(600, blocks[i].v.length >= 5 ? 42 : 56, 'serif');
      ctx.textAlign = 'left';
      ctx.fillText(blocks[i].v, bx, 254);
      ctx.fillStyle = 'rgba(120, 96, 60, 0.76)';
      ctx.font = font(400, 19);
      ctx.fillText(blocks[i].l, bx, 284);
    }

    // 小地图：这一年去过的城亮着
    var mx = 56;
    var my = 318;
    var mw = 300;
    var mh = 300;
    ctx.save();
    ctx.strokeStyle = 'rgba(120, 96, 60, 0.16)';
    ctx.lineWidth = 1;
    roundRect(ctx, mx, my, mw, mh, 18);
    ctx.stroke();
    ctx.translate(mx, my);
    var cx = mw / 2;
    var cy = mh / 2;
    var R = mw / 2 - 30;
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(120, 96, 60, 0.14)';
    ctx.setLineDash([3, 5]);
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    for (var j = 0; j < DEST.length; j++) {
      var d = DEST[j];
      var ang = (dirDeg(d.dir) * Math.PI) / 180;
      var rad = R * mapRadius(d.km);
      var px = cx + Math.cos(ang) * rad;
      var py = cy + Math.sin(ang) * rad;
      if (ys.cities[d.id]) {
        ctx.beginPath();
        ctx.fillStyle = rarityOf(peekCity(d.id).best || 'common').color;
        ctx.globalAlpha = 0.9;
        ctx.arc(px, py, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else {
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(120, 96, 60, 0.2)';
        ctx.arc(px, py, 2.4, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.beginPath();
    ctx.fillStyle = 'rgba(201, 168, 119, 0.95)';
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(120, 96, 60, 0.62)';
    ctx.font = font(400, 14);
    ctx.textAlign = 'left';
    ctx.fillText(t().mapHome, cx + 8, cy + 4);
    ctx.restore();

    // 这一年最好看的几张
    var best3 = mosaicCards(3);
    for (var b = 0; b < best3.length; b++) {
      var tw = 94;
      var th = 125;
      var tx = 388 + b * (tw + 10);
      var ty = 320;
      var tmp = document.createElement('canvas');
      tmp.width = tw;
      tmp.height = th;
      drawCard(tmp, best3[b], tw, th);
      ctx.drawImage(tmp, tx, ty);
    }
    if (!best3.length) {
      ctx.fillStyle = 'rgba(120, 96, 60, 0.6)';
      ctx.font = font(400, 18);
      ctx.textAlign = 'left';
      ctx.fillText(t().yearEmpty, 388, 360);
    }
    ctx.fillStyle = 'rgba(120, 96, 60, 0.62)';
    ctx.font = font(400, 16);
    ctx.textAlign = 'left';
    ctx.fillText(t().yearBest3, 388, 476);

    // 明细
    for (var r2 = 0; r2 < rows.length; r2++) {
      var ry = rowsY + r2 * rowH;
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(120, 96, 60, 0.72)';
      ctx.font = font(400, 19);
      ctx.fillText(rows[r2][0], 56, ry);
      ctx.fillStyle = '#40372b';
      ctx.font = font(600, 25);
      var val = rows[r2][1];
      if (ctx.measureText(val).width > 560) ctx.font = font(600, 20);
      ctx.fillText(val, 56, ry + 31);
    }

    // 四档统计
    var maxRar = 1;
    for (var k = 0; k < RARITY_KEYS.length; k++) maxRar = Math.max(maxRar, ys.rar[RARITY_KEYS[k]] || 0);
    for (var k2 = 0; k2 < RARITY_KEYS.length; k2++) {
      var key = RARITY_KEYS[k2];
      var yy = rarY + k2 * 52 + 16;
      var rc = rarityOf(key);
      ctx.textAlign = 'left';
      ctx.fillStyle = rc.color;
      ctx.font = font(600, 19);
      ctx.fillText(rarityLabel(key), 56, yy);
      var bw = Math.round((300 * (ys.rar[key] || 0)) / maxRar);
      ctx.fillStyle = 'rgba(120, 96, 60, 0.1)';
      roundRect(ctx, 170, yy - 16, 300, 18, 9);
      ctx.fill();
      if (bw > 0) {
        ctx.fillStyle = rc.color;
        ctx.globalAlpha = 0.72;
        roundRect(ctx, 170, yy - 16, Math.max(18, bw), 18, 9);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = 'rgba(80, 68, 52, 0.9)';
      ctx.font = font(600, 18);
      ctx.textAlign = 'left';
      ctx.fillText(String(ys.rar[key] || 0), 482, yy);
    }

    // 猫
    ctx.save();
    ctx.globalAlpha = 0.92;
    if (state.catImg) {
      var iw = state.catImg.naturalWidth || state.catImg.width || 0;
      var ih = state.catImg.naturalHeight || state.catImg.height || 0;
      if (iw > 0 && ih > 0) {
        var fit = Math.min(140 / iw, 140 / ih);
        ctx.drawImage(state.catImg, W - 56 - iw * fit, H - 240, iw * fit, ih * fit);
      }
    } else {
      ctx.translate(W - 150, H - 230);
      ctx.scale(0.78, 0.78);
      drawCatFallback(ctx, 0, 0, 150);
    }
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(120, 96, 60, 0.6)';
    ctx.font = font(400, 17);
    ctx.fillText(t().yearFoot, 56, H - 52);
    ctx.textAlign = 'right';
    ctx.fillText(String(ys.year), W - 56, H - 52);
    drawPaw(ctx, W - 74, H - 96, 15, 'rgba(200, 160, 110, 0.5)');
  }

  function mosaicksTop(n) {
    return mosaicCards(n);
  }

  function exportYear() {
    var ys = yearStats();
    if (!ys.trips) {
      showToast(t().yearEmpty);
      return;
    }
    var cv = document.createElement('canvas');
    drawYear(cv, ys);
    saveCanvasPng(cv, 'kurocat-travel-year-' + ys.year + '.png', t().yearSaved);
  }

  function renderDex(wrap) {
    var known = dexCount();
    setText('album-sub', fmt(t().dexSub, { a: known, b: DEST.length }));
    var sum = document.createElement('div');
    sum.className = 'dex-sum';
    var pct = Math.round((known / DEST.length) * 100);
    sum.textContent = fmt(t().dexHead, { a: known, b: DEST.length, p: pct });
    wrap.appendChild(sum);
    var bar = document.createElement('div');
    bar.className = 'citybar dex-bar';
    var fill = document.createElement('i');
    fill.style.width = pct + '%';
    bar.appendChild(fill);
    wrap.appendChild(bar);

    var lg = document.createElement('div');
    lg.className = 'dex-legend';
    for (var ti = 0; ti < TAGS.length; ti++) {
      var tg = TAGS[ti];
      var chip = document.createElement('span');
      chip.className = 'dex-tag tg-' + tg;
      chip.textContent = TAG_ICON[tg] + ' ' + tagName(tg);
      chip.title = t().dexTagTip;
      lg.appendChild(chip);
    }
    wrap.appendChild(lg);

    for (var ri = 0; ri < REGIONS.length; ri++) {
      (function (reg) {
        var got = 0;
        for (var q = 0; q < reg.ids.length; q++) {
          if (giftKnown(destById(reg.ids[q]))) got++;
        }
        var sec = document.createElement('section');
        sec.className = 'region';
        var head = document.createElement('div');
        head.className = 'region-head';
        var name = document.createElement('b');
        name.textContent = regionLabel(reg);
        var tags = document.createElement('span');
        tags.className = 'region-tags';
        tags.textContent = fmt(t().wallRegion, { a: got, b: reg.ids.length });
        head.appendChild(name);
        head.appendChild(tags);
        sec.appendChild(head);

        var grid = document.createElement('div');
        grid.className = 'dex-grid';
        for (var i = 0; i < reg.ids.length; i++) {
          (function (id) {
            var dest = destById(id);
            var got2 = giftKnown(dest);
            var cnt = Number(store.bag[dest.gift]) || 0;
            var first = Number(store.giftFirst && store.giftFirst[dest.gift]) || 0;
            var cell = document.createElement('div');
            cell.className = 'dex-cell' + (got2 ? ' is-got' : ' is-locked') + ' tg-' + tagOf(dest.gift);
            var nm = document.createElement('b');
            nm.textContent = got2 ? dest.gift : '??';
            var city = document.createElement('span');
            city.textContent = dest.zh;
            var extra = document.createElement('i');
            if (got2) {
              extra.textContent = (cnt > 1 ? '×' + cnt + ' · ' : '') + (first ? fmtDate(first) : '');
              cell.title = fmt(t().dexCellTip, {
                gift: dest.gift,
                city: dest.zh,
                taste: tagName(tagOf(dest.gift)),
                n: cnt,
              });
            } else {
              extra.textContent = t().dexUnknown;
              cell.title = t().dexLockedTip;
            }
            cell.appendChild(nm);
            cell.appendChild(city);
            cell.appendChild(extra);
            cell.addEventListener('click', function () {
              openCity(dest);
            });
            grid.appendChild(cell);
          })(reg.ids[i]);
        }
        sec.appendChild(grid);
        wrap.appendChild(sec);
      })(REGIONS[ri]);
    }
    if (!wrap.children.length) {
      var empty = document.createElement('div');
      empty.className = 'wall-empty';
      empty.textContent = t().dexEmpty;
      wrap.appendChild(empty);
    }
  }

  function openCity(dest) {
    state.cityView = dest;
    var box = $('city');
    if (!box) return;
    box.hidden = false;
    var c = peekCity(dest.id);
    var nameEl = $('city-name');
    if (nameEl) nameEl.textContent = c.count > 0 ? dest.zh : t().unknown;
    var subEl = $('city-sub');
    if (subEl) subEl.textContent = c.count > 0 ? dest.zh + ' · ' + dest.en : t().locked;
    var countEl = $('city-count');
    if (countEl) countEl.textContent = fmt(t().cityCount, { n: c.count || 0 });
    var fullEl = $('city-full');
    if (fullEl) {
      var got = 0;
      for (var i = 0; i < RARITY_KEYS.length; i++) if (c.rar[RARITY_KEYS[i]]) got++;
      fullEl.textContent = got >= 4 ? t().fullDone : fmt(t().fullHall, { a: got });
      fullEl.className = 'city-full' + (got >= 4 ? ' is-done' : '');
    }

    var slots = $('city-slots');
    if (slots) {
      slots.textContent = '';
      for (var j = 0; j < RARITY_KEYS.length; j++) {
        (function (key) {
          var n = Number(c.rar[key]) || 0;
          var el = document.createElement('div');
          el.className = 'slot ' + rarityOf(key).cls + (n > 0 ? ' got' : ' empty');
          var inner = document.createElement('div');
          inner.className = 'inner';
          inner.textContent = n > 0 ? '✓' : '?';
          var lbl = document.createElement('span');
          lbl.textContent = rarityLabel(key) + (n > 0 ? ' ×' + n : '');
          el.appendChild(inner);
          el.appendChild(lbl);
          slots.appendChild(el);
        })(RARITY_KEYS[j]);
      }
    }

    var list = $('city-entries');
    if (list) {
      list.textContent = '';
      var items = entriesOf(dest);
      var unlocked = unlockedEntries(dest);
      for (var k = 0; k < items.length; k++) {
        var row = document.createElement('div');
        row.className = 'entry' + (k >= unlocked ? ' is-locked' : '');
        var key = document.createElement('span');
        key.className = 'k';
        key.textContent = t()['entry' + items[k].k.charAt(0).toUpperCase() + items[k].k.slice(1)];
        var val = document.createElement('span');
        val.className = 'v';
        val.textContent = k < unlocked ? items[k].v : t().lockedEntry;
        row.appendChild(key);
        row.appendChild(val);
        list.appendChild(row);
      }
    }

    var cardsBtn = $('btn-city-cards');
    if (cardsBtn) {
      cardsBtn.textContent = t().cardsThis + '（' + (c.count || 0) + '）';
      cardsBtn.disabled = !(c.count > 0);
      cardsBtn.onclick = function () {
        var card = bestCardOf(dest.id);
        if (card) openDetail(card);
      };
    }
  }

  function closeCity() {
    var box = $('city');
    if (box) box.hidden = true;
    state.cityView = null;
  }

  function renderBag() {
    var wrap = $('bag-body');
    if (!wrap) return;
    wrap.textContent = '';
    setText('bag-sub', t().bagSub);

    function block(titleText, extraText) {
      var b = document.createElement('div');
      b.className = 'bag-block';
      var h = document.createElement('div');
      h.className = 'bag-title';
      var bb = document.createElement('b');
      bb.textContent = titleText;
      h.appendChild(bb);
      if (extraText) {
        var sp = document.createElement('span');
        sp.textContent = extraText;
        h.appendChild(sp);
      }
      b.appendChild(h);
      return b;
    }

    // 这一册
    var book = block(t().blockBook);
    var sg = document.createElement('div');
    sg.className = 'stat-grid';
    var data = [
      [String(store.stats.trips || 0), t().statTrips],
      [String(store.cards.length), t().statCards],
      [obtainedCount() + '/' + DEST.length, t().statPlaces],
    ];
    for (var i = 0; i < data.length; i++) {
      var cell = document.createElement('div');
      cell.className = 'stat-cell';
      var b = document.createElement('b');
      b.textContent = data[i][0];
      var sp2 = document.createElement('span');
      sp2.textContent = data[i][1];
      cell.appendChild(b);
      cell.appendChild(sp2);
      sg.appendChild(cell);
    }
    book.appendChild(sg);
    wrap.appendChild(book);

    // 收藏进度：四档合计 + 全部城市进度
    var rar = block(t().blockRar, fmt(t().fullHouses, { n: fullHouseCount() }));
    var totals = {};
    var j;
    for (j = 0; j < RARITY_KEYS.length; j++) totals[RARITY_KEYS[j]] = 0;
    Object.keys(store.city).forEach(function (k) {
      var c = store.city[k] || {};
      if (!c.rar) return;
      RARITY_KEYS.forEach(function (key) {
        totals[key] += Number(c.rar[key]) || 0;
      });
    });
    var row = document.createElement('div');
    row.className = 'rar-row';
    for (j = 0; j < RARITY_KEYS.length; j++) {
      var key = RARITY_KEYS[j];
      var rc = document.createElement('div');
      rc.className = 'rar-cell ' + rarityOf(key).cls + (totals[key] > 0 ? '' : ' is-zero');
      var num = document.createElement('b');
      num.textContent = String(totals[key]);
      var lb = document.createElement('span');
      lb.textContent = rarityLabel(key);
      rc.appendChild(num);
      rc.appendChild(lb);
      row.appendChild(rc);
    }
    rar.appendChild(row);

    var pct = Math.round((obtainedCount() / DEST.length) * 100);
    var cl = document.createElement('div');
    cl.className = 'citybar-label';
    var clL = document.createElement('span');
    clL.textContent = fmt(t().citiesDone, { a: obtainedCount(), b: DEST.length });
    var clR = document.createElement('span');
    clR.textContent = pct + '%';
    cl.appendChild(clL);
    cl.appendChild(clR);
    rar.appendChild(cl);
    var cb = document.createElement('div');
    cb.className = 'citybar';
    var cbi = document.createElement('i');
    cbi.style.width = pct + '%';
    cb.appendChild(cbi);
    rar.appendChild(cb);
    wrap.appendChild(rar);

    // 特产
    var gifts = Object.keys(store.bag);
    var gblock = block(t().bagGift, String(gifts.length));
    if (!gifts.length) {
      var ge = document.createElement('div');
      ge.className = 'empty';
      ge.textContent = t().emptyBag;
      gblock.appendChild(ge);
    } else {
      var gg = document.createElement('div');
      gg.className = 'bag-grid';
      gifts.sort(function (a, b2) {
        return (store.bag[b2] || 0) - (store.bag[a] || 0);
      });
      for (var k = 0; k < gifts.length; k++) {
        var item = document.createElement('span');
        item.className = 'bag-item';
        item.textContent = gifts[k];
        var bb2 = document.createElement('b');
        bb2.textContent = '×' + store.bag[gifts[k]];
        item.appendChild(bb2);
        gg.appendChild(item);
      }
      gblock.appendChild(gg);
    }
    wrap.appendChild(gblock);

    // 1.9.0 菜谱册：做过的便当名，没做过的显示条件
    var doneKeys = Object.keys(store.recipes || {});
    var rb = block(t().blockRecipe, doneKeys.length + '/' + RECIPES.length);
    var rgrid = document.createElement('div');
    rgrid.className = 'recipe-grid';
    for (var ri2 = 0; ri2 < RECIPES.length; ri2++) {
      (function (rec) {
        var got = store.recipes && store.recipes[rec.k];
        var cell = document.createElement('div');
        cell.className = 'recipe-cell' + (got ? ' is-got' : '');
        var nm2 = document.createElement('b');
        nm2.textContent = got ? (state.lang === 'zh' ? rec.zh : rec.en) : '??';
        var sub2 = document.createElement('span');
        if (got) {
          sub2.textContent = fmt(t().recipeTimes, { n: Number(got.n) || 1 });
        } else {
          sub2.textContent = t()[rec.how] || '';
        }
        cell.appendChild(nm2);
        cell.appendChild(sub2);
        rgrid.appendChild(cell);
      })(RECIPES[ri2]);
    }
    rb.appendChild(rgrid);
    wrap.appendChild(rb);

    // 朋友
    var pblock = block(t().bagPal, String(store.pals.length));
    if (!store.pals.length) {
      var pe = document.createElement('div');
      pe.className = 'empty';
      pe.textContent = t().emptyBag;
      pblock.appendChild(pe);
    } else {
      var pg = document.createElement('div');
      pg.className = 'bag-grid';
      for (var m = 0; m < store.pals.length; m++) {
        var pi = document.createElement('span');
        var pc = Number(store.palCount[store.pals[m]]) || 0;
        pi.className = 'bag-item' + (pc >= 3 ? ' is-pal-old' : '');
        pi.textContent = palLabel(store.pals[m]) + (pc ? ' ×' + pc : '');
        pg.appendChild(pi);
      }
      pblock.appendChild(pg);
    }
    wrap.appendChild(pblock);

    // 路上捡的小东西
    var trs = Object.keys(store.trinkets);
    var tblock2 = block(t().blockTrinket, String(trs.length));
    if (!trs.length) {
      var te2 = document.createElement('div');
      te2.className = 'empty';
      te2.textContent = t().emptyBag;
      tblock2.appendChild(te2);
    } else {
      var tg = document.createElement('div');
      tg.className = 'bag-grid';
      trs.sort(function (a, b3) {
        return (store.trinkets[b3] || 0) - (store.trinkets[a] || 0);
      });
      for (var q = 0; q < trs.length; q++) {
        (function (name) {
          var ti = document.createElement('span');
          ti.className = 'bag-item trinket' + (store.desk === name ? ' is-desk' : '');
          ti.textContent = name;
          ti.title = store.desk === name ? t().hintDeskOff : t().hintDeskOn;
          var tb2 = document.createElement('b');
          tb2.textContent = '×' + store.trinkets[name];
          ti.appendChild(tb2);
          ti.addEventListener('click', function () {
            toggleDesk(name);
          });
          tg.appendChild(ti);
        })(trs[q]);
      }
      tblock2.appendChild(tg);
    }
    wrap.appendChild(tblock2);

    // 1.6.0 送出去的礼物
    var givenKeys = Object.keys(store.given);
    var gvBlock = block(t().givenBlock, String(givenKeys.length));
    if (!givenKeys.length) {
      var gve = document.createElement('div');
      gve.className = 'empty';
      gve.textContent = t().givenEmpty;
      gvBlock.appendChild(gve);
    } else {
      var gvg = document.createElement('div');
      gvg.className = 'bag-grid';
      givenKeys.sort(function (a, b4) {
        return (store.given[b4] || 0) - (store.given[a] || 0);
      });
      for (var v = 0; v < givenKeys.length; v++) {
        var gi = document.createElement('span');
        gi.className = 'bag-item gave';
        gi.textContent = givenKeys[v];
        var gb = document.createElement('b');
        gb.textContent = '×' + store.given[givenKeys[v]];
        gi.appendChild(gb);
        gvg.appendChild(gi);
      }
      gvBlock.appendChild(gvg);
    }
    wrap.appendChild(gvBlock);

    // 1.8.0 来过谁
    var vlog = store.visits.log || [];
    var vb = block(t().blockVisit, String(vlog.length));
    if (!vlog.length) {
      var ve = document.createElement('div');
      ve.className = 'empty';
      ve.textContent = t().visitEmpty;
      vb.appendChild(ve);
    } else {
      var vlist = document.createElement('div');
      vlist.className = 'visit-log';
      var recentV = vlog.slice(-8).reverse();
      for (var vv = 0; vv < recentV.length; vv++) {
        var vvRow = document.createElement('div');
        vvRow.className = 'visit-log-row' + (recentV[vv].ok ? '' : ' is-missed');
        var vvName = document.createElement('b');
        vvName.textContent = palLabel(recentV[vv].pal);
        var vvTxt = document.createElement('span');
        vvTxt.textContent = recentV[vv].ok
          ? (recentV[vv].item ? fmt(t().visitGot, { item: recentV[vv].item }) : t().visitByeLog)
          : t().visitMissed;
        var vvDate = document.createElement('em');
        vvDate.textContent = fmtDate(recentV[vv].at);
        vvRow.appendChild(vvName);
        vvRow.appendChild(vvTxt);
        vvRow.appendChild(vvDate);
        vlist.appendChild(vvRow);
      }
      vb.appendChild(vlist);
    }
    wrap.appendChild(vb);

    // 最近的足迹
    var tblock = block(t().blockTrail);
    var recent = store.cards.slice(-4).reverse();
    if (!recent.length) {
      var te = document.createElement('div');
      te.className = 'empty';
      te.textContent = t().trailEmpty;
      tblock.appendChild(te);
    } else {
      var trail = document.createElement('div');
      trail.className = 'trail';
      for (var n = 0; n < recent.length; n++) {
        var card = recent[n];
        var trow = document.createElement('div');
        trow.className = 'trail-row';
        var dot = document.createElement('i');
        dot.className = 'trail-dot';
        var nameTxt = document.createElement('b');
        nameTxt.textContent = destById(card.d).zh;
        var tierTxt = document.createElement('span');
        tierTxt.textContent = rarityLabel(card.r);
        var dateTxt = document.createElement('span');
        dateTxt.className = 'trail-date';
        dateTxt.textContent = fmtDate(card.t);
        trow.appendChild(dot);
        trow.appendChild(nameTxt);
        trow.appendChild(tierTxt);
        trow.appendChild(dateTxt);
        trail.appendChild(trow);
      }
      tblock.appendChild(trail);
    }
    wrap.appendChild(tblock);
  }

  function render() {
    applyTheme();
    renderStatus();
    renderTabs();
    renderInbox();
    renderAlbum();
    renderBag();
    renderPrep();
    renderTips();
    renderLetterStrip();
    renderVisit();
    setText('foot-note', t().note);
    setText('energy-rule', t().energyRule);
    setText('lg-common', rarityLabel('common'));
    setText('lg-rare', rarityLabel('rare'));
    setText('lg-epic', rarityLabel('epic'));
    setText('lg-legend', rarityLabel('legend'));
    var titleEl = $('title');
    if (titleEl) titleEl.textContent = state.catName ? (state.lang === 'zh' ? state.catName + ' 的旅行记' : state.catName + "'s Travel Notes") : t().title;
    var subEl = $('sub');
    if (subEl) subEl.textContent = t().sub;
    var btnPng = $('btn-png');
    if (btnPng) btnPng.textContent = t().exportNewest;
    var btnMonth = $('btn-month');
    if (btnMonth) btnMonth.textContent = t().monthBtn;
    var boostLbl = $('boost-label');
    if (boostLbl) boostLbl.textContent = t().boost;
    syncBridgeUI();
    applyHints();
  }

  function openDetail(card) {
    if (!card) return;
    state.detail = card;
    var dest = destById(card.d);
    var box = $('detail');
    if (!box) return;
    box.hidden = false;
    var name = $('detail-name');
    if (name) name.textContent = dest.zh + ' · ' + dest.en;
    var tier = $('detail-tier');
    if (tier) {
      tier.textContent = rarityLabel(card.r);
      tier.style.color = rarityOf(card.r).color;
    }
    var note = $('detail-note');
    if (note) note.textContent = cardLines(card, dest).join(' ');
    var d1 = $('detail-date');
    if (d1) d1.textContent = fmtDate(card.t);
    var d2 = $('detail-gift');
    if (d2) d2.textContent = card.g || t().none;
    var d3 = $('detail-pal');
    if (d3) {
      if (card.p) {
        var seenN = Number(store.palCount && store.palCount[card.p]) || 0;
        if (seenN >= 3) d3.textContent = fmt(t().detailPalOld, { name: palLabel(card.p), n: seenN });
        else d3.textContent = palLabel(card.p) + (seenN ? ' · ' + fmt(t().palTrips, { n: seenN }) : '');
      } else d3.textContent = t().none;
    }
    var d4 = $('detail-dup');
    if (d4) {
      var cc = peekCity(card.d);
      d4.textContent = cc.count > 1 ? fmt(t().dup, { n: cc.count }) + ' · ' + dest.zh : '';
    }
    var lblDate = $('lbl-detail-date');
    if (lblDate) lblDate.textContent = t().dateLbl;
    var lblGift = $('lbl-detail-gift');
    if (lblGift) lblGift.textContent = t().giftLbl;
    var lblPal = $('lbl-detail-pal');
    if (lblPal) lblPal.textContent = t().palLbl;
    var dEgg = $('detail-egg');
    if (dEgg) {
      var eg = eggOf(card.e);
      var eggTxt = eg ? (state.lang === 'zh' ? eg.zh : eg.k) : '';
      if (!eggTxt && state.lang === 'zh' && card.fl) eggTxt = card.f + '：' + card.fl;
      if (!eggTxt && state.lang === 'zh') eggTxt = CITY_EGG[dest.id] || '';
      dEgg.textContent = eggTxt || t().none;
    }
    var dTrinket = $('detail-trinket');
    if (dTrinket) dTrinket.textContent = card.x || t().none;
    var lblEgg = $('lbl-detail-egg');
    if (lblEgg) lblEgg.textContent = t().eggLbl;
    var lblTrinket = $('lbl-detail-trinket');
    if (lblTrinket) lblTrinket.textContent = t().trinketLbl;

    // 1.6.0 行李 / 送礼 / 回礼 / 路上发来的话
    var dLug = $('detail-lug');
    if (dLug) {
      var lugItem = lugByKey(card.lug);
      dLug.textContent = lugItem ? lugItem.icon + ' ' + lugItem.zh : t().prepNoLug;
    }
    var lblLug = $('lbl-detail-lug');
    if (lblLug) lblLug.textContent = t().detailLug;
    var dGi = $('detail-gift-out');
    if (dGi) dGi.textContent = card.gs || t().none;
    var lblGi = $('lbl-detail-gift-out');
    if (lblGi) lblGi.textContent = t().detailGiftGiven;
    // 1.9.0 这趟带的便当
    var lblBn = $('lbl-detail-bento');
    if (lblBn) lblBn.textContent = t().prepBento;
    var dBn = $('detail-bento');
    if (dBn) {
      var recBn = card.bn ? recipeByKey(card.bn) : null;
      dBn.textContent = recBn
        ? (state.lang === 'zh' ? recBn.zh : recBn.en) + (Array.isArray(card.bt2) && card.bt2.length ? ' · ' + tagsLabel(card.bt2) : '')
        : t().none;
      var wrapBn = $('row-bento');
      if (wrapBn) wrapBn.hidden = !card.bn;
    }
    var dGb = $('detail-gift-back');
    if (dGb) {
      dGb.textContent = card.rg || t().none;
      var wrapGb = $('row-gift-back');
      if (wrapGb) wrapGb.hidden = !card.rg;
    }
    var lblGb = $('lbl-detail-gift-back');
    if (lblGb) lblGb.textContent = t().detailGiftBack;
    var ltBox = $('detail-letters');
    if (ltBox) {
      ltBox.textContent = '';
      var lts = Array.isArray(card.lt) ? card.lt : [];
      ltBox.hidden = !lts.length;
      if (lts.length) {
        var ltTitle = document.createElement('div');
        ltTitle.className = 'detail-letters-title';
        ltTitle.textContent = t().detailLetters;
        ltBox.appendChild(ltTitle);
        for (var lx = 0; lx < lts.length; lx++) {
          var lrow = document.createElement('div');
          lrow.className = 'detail-letter';
          var ltime = document.createElement('b');
          ltime.textContent = lts[lx].h || '';
          var ltxt = document.createElement('span');
          ltxt.textContent = lts[lx].x || '';
          lrow.appendChild(ltime);
          lrow.appendChild(ltxt);
          ltBox.appendChild(lrow);
          if (lts[lx].r) {
            var lrep = document.createElement('div');
            lrep.className = 'detail-letter-rep';
            for (var lj = 0; lj < LETTER_REPLIES.length; lj++) {
              if (LETTER_REPLIES[lj].k === lts[lx].r) lrep.textContent = LETTER_REPLIES[lj].line;
            }
            ltBox.appendChild(lrep);
          }
        }
      }
    }
    var btnSave = $('btn-detail-png');
    if (btnSave) btnSave.textContent = t().saveThis;
    var btnCopy = $('btn-detail-copy');
    if (btnCopy) btnCopy.textContent = t().copyThis;
    drawCard($('detail-canvas'), card, 600, 800);
  }

  function closeDetail() {
    var box = $('detail');
    if (box) box.hidden = true;
    state.detail = null;
  }

  function exportCard(card) {
    if (!card) return;
    var api = window.KuroSkill;
    if (!api || !api.image) {
      showToast(t().fail);
      return;
    }
    var cv = document.createElement('canvas');
    drawCard(cv, card, 1200, 1600);
    var dest = destById(card.d);
    var name = 'kurocat-' + dest.id + '-' + fmtDate(card.t).replace(/\./g, '') + '.png';
    var url;
    try {
      url = cv.toDataURL('image/png');
    } catch (e) {
      showToast(t().fail);
      return;
    }
    try {
      api.image
        .savePng(url, name)
        .then(function () {
          showToast(t().saved);
        })
        .catch(function () {
          showToast(t().fail);
        });
    } catch (e) {
      showToast(t().fail);
    }
  }

  // ---------------- 1.7.0 本月战报 ----------------

  var MON_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function monthLabel(ts) {
    var d = new Date(ts || Date.now());
    if (state.lang === 'zh') return d.getFullYear() + ' 年 ' + (d.getMonth() + 1) + ' 月';
    return MON_EN[d.getMonth()] + ' ' + d.getFullYear();
  }

  function drawReport(canvas, ms) {
    if (!canvas || !ms) return;
    var W = 720;
    var H = 1280;
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    var zh = state.lang === 'zh';

    ctx.fillStyle = '#fdfaf3';
    ctx.fillRect(0, 0, W, H);
    var g = ctx.createLinearGradient(0, 0, 0, 320);
    g.addColorStop(0, 'rgba(246, 239, 225, 1)');
    g.addColorStop(1, 'rgba(253, 250, 243, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, 320);

    var font = function (w, s, fam) {
      return w + ' ' + s + 'px "PingFang SC", "Microsoft YaHei", ' + (fam || 'sans-serif');
    };

    // 标题
    ctx.textAlign = 'left';
    ctx.fillStyle = '#3d3226';
    ctx.font = font(600, 44, 'serif');
    ctx.fillText(t().monthTitle, 60, 118);
    ctx.fillStyle = 'rgba(120, 96, 60, 0.8)';
    ctx.font = font(400, 22);
    ctx.fillText(monthLabel(Date.now()) + (state.catName ? ' · ' + state.catName : ''), 60, 158);

    // 三个大数字
    var blocks = [
      { v: String(ms.trips), l: t().monthTrips },
      { v: String(ms.cityCount), l: t().monthCities },
      { v: String(ms.km), l: t().monthKm },
    ];
    for (var i = 0; i < blocks.length; i++) {
      var bx = 60 + i * 220;
      ctx.fillStyle = '#3d3226';
      var big = blocks[i].v.length >= 5 ? 46 : blocks[i].v.length >= 4 ? 54 : 62;
      ctx.font = font(600, big, 'serif');
      ctx.textAlign = 'left';
      ctx.fillText(blocks[i].v, bx, 268);
      ctx.fillStyle = 'rgba(120, 96, 60, 0.78)';
      ctx.font = font(400, 20);
      ctx.fillText(blocks[i].l, bx, 300);
    }

    // 分隔线
    ctx.strokeStyle = 'rgba(120, 96, 60, 0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(60, 340);
    ctx.lineTo(W - 60, 340);
    ctx.stroke();

    // 稀有度四档
    var maxRar = 1;
    RARITY_KEYS.forEach(function (k) {
      if ((ms.rar[k] || 0) > maxRar) maxRar = ms.rar[k];
    });
    for (var ri = 0; ri < RARITY_KEYS.length; ri++) {
      var key = RARITY_KEYS[ri];
      var y = 396 + ri * 66;
      var rc = rarityOf(key);
      ctx.textAlign = 'left';
      ctx.fillStyle = rc.color;
      ctx.font = font(600, 22);
      ctx.fillText(rarityLabel(key), 60, y);
      var bw = Math.round((420 * (ms.rar[key] || 0)) / maxRar);
      ctx.fillStyle = 'rgba(120, 96, 60, 0.1)';
      roundRect(ctx, 190, y - 19, 420, 22, 11);
      ctx.fill();
      if (bw > 0) {
        ctx.fillStyle = rc.color;
        ctx.globalAlpha = 0.72;
        roundRect(ctx, 190, y - 19, Math.max(22, bw), 22, 11);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = 'rgba(80, 68, 52, 0.9)';
      ctx.font = font(600, 20);
      ctx.textAlign = 'right';
      ctx.fillText(String(ms.rar[key] || 0), W - 60, y);
    }

    // 明细几行
    var rows = [];
    if (ms.best) rows.push([t().monthRare, rarityLabel(ms.best)]);
    if (ms.top) rows.push([t().monthTop, destById(ms.top).zh + ' ×' + ms.topN]);
    var pals = topKeys(ms.pals, 4);
    if (pals.length) rows.push([t().monthPal, pals.join('、')]);
    var gifts = topKeys(ms.gifts, 4);
    if (gifts.length) rows.push([t().monthGift, gifts.join('、')]);
    for (var j = 0; j < rows.length; j++) {
      var ry = 720 + j * 74;
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(120, 96, 60, 0.72)';
      ctx.font = font(400, 20);
      ctx.fillText(rows[j][0], 60, ry);
      ctx.fillStyle = '#40372b';
      ctx.font = font(600, 26);
      var val = rows[j][1];
      if (ctx.measureText(val).width > 480) {
        ctx.font = font(600, 21);
      }
      ctx.fillText(val, 60, ry + 32);
    }

    // 猫的剪影 / 照片
    ctx.save();
    ctx.globalAlpha = 0.9;
    if (state.catImg) {
      var iw = state.catImg.naturalWidth || state.catImg.width || 0;
      var ih = state.catImg.naturalHeight || state.catImg.height || 0;
      if (iw > 0 && ih > 0) {
        var fit = Math.min(180 / iw, 180 / ih);
        ctx.drawImage(state.catImg, W - 60 - iw * fit, 940, iw * fit, ih * fit);
      }
    } else {
      ctx.translate(W - 150, 1010);
      ctx.scale(0.9, 0.9);
      drawCatFallback(ctx, 0, 0, 150);
    }
    ctx.restore();

    // 页脚
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(120, 96, 60, 0.6)';
    ctx.font = font(400, 18);
    ctx.fillText(t().monthFoot, 60, H - 84);
    ctx.textAlign = 'right';
    ctx.fillText(monthLabel(Date.now()), W - 60, H - 84);
    drawPaw(ctx, W - 66, H - 120, 16, 'rgba(200, 160, 110, 0.55)');
  }

  function exportReport() {
    var ms = monthStats();
    if (!ms.trips) {
      showToast(t().monthEmpty);
      return;
    }
    var api = window.KuroSkill;
    if (!api || !api.image || typeof api.image.savePng !== 'function') {
      showToast(t().fail);
      return;
    }
    var cv = document.createElement('canvas');
    drawReport(cv, ms);
    var name = 'kurocat-travel-report-' + ms.key.replace('-', '') + '.png';
    try {
      api.image
        .savePng(cv.toDataURL('image/png'), name)
        .then(function () {
          showToast(t().monthSaved);
        })
        .catch(function () {
          showToast(t().fail);
        });
    } catch (e) {
      showToast(t().fail);
    }
  }

  function copyCard(card) {
    var api = window.KuroSkill;
    if (!card || !api || !api.image || typeof api.image.copyPng !== 'function') return;
    var cv = document.createElement('canvas');
    drawCard(cv, card, 1200, 1600);
    try {
      api.image
        .copyPng(cv.toDataURL('image/png'))
        .then(function () {
          showToast(t().copied);
        })
        .catch(function () {});
    } catch (e) {}
  }

  // ---------------- 持久化 ----------------

  function snapshot() {
    return {
      v: 5,
      cards: store.cards,
      city: store.city,
      trip: store.trip,
      bento: store.bento,
      lastDay: store.lastDay,
      bag: store.bag,
      pals: store.pals,
      usedKeys: store.usedKeys,
      energyDay: store.energyDay,
      stats: store.stats,
      trinkets: store.trinkets,
      palCount: store.palCount,
      letters: store.letters,
      pity: store.pity,
      luggage: store.luggage,
      giftSel: store.giftSel,
      given: store.given,
      seenTips: store.seenTips,
      cat: store.cat, // 1.8.0
      visits: store.visits, // 1.8.0
      desk: store.desk, // 1.8.0
      advice: store.advice, // 1.8.0
      charm: store.charm, // 1.8.0
      bentoPick: store.bentoPick, // 1.9.0
      bentoLast: store.bentoLast, // 1.9.0
      recipes: store.recipes, // 1.9.0
      giftFirst: store.giftFirst, // 1.9.0
      ui: {
        bubble: state.bridgeBubble,
        dock: state.bridgeDock,
        desk: state.bridgeDesk,
        sfx: state.sfx,
        tab: state.tab,
        inboxTab: state.inboxTab,
        albumTab: state.albumTab,
        moreOpen: state.moreOpen,
        bentoOpen: state.bentoOpen,
        theme: state.theme,
        letterNotify: state.letterNotify,
        wallFilter: state.wallFilter,
      },
    };
  }

  function persist() {
    var api = window.KuroSkill;
    if (!api || !api.storage || typeof api.storage.set !== 'function') return;
    try {
      api.storage
        .set('travel', snapshot())
        .then(function () {})
        .catch(function () {});
    } catch (e) {}
  }

  function applyStored(raw) {
    if (!raw || typeof raw !== 'object') return;
    if (Array.isArray(raw.cards)) {
      store.cards = raw.cards.filter(function (c) {
        return c && typeof c.d === 'string';
      });
    }
    if (raw.city && typeof raw.city === 'object' && Object.keys(raw.city).length) {
      Object.keys(raw.city).forEach(function (k) {
        var v = raw.city[k] || {};
        store.city[k] = { count: Number(v.count) || 0, best: v.best || '', rar: v.rar || {}, last: Number(v.last) || 0 };
      });
    } else {
      // v1 → v2 迁移：从卡片明细回填城市统计
      store.cards.forEach(function (c) {
        var cc = cityOf(c.d);
        cc.count += 1;
        cc.last = Math.max(cc.last || 0, Number(c.t) || 0);
        cc.rar[c.r] = (Number(cc.rar[c.r]) || 0) + 1;
        if (!cc.best || RARITY_KEYS.indexOf(c.r) > RARITY_KEYS.indexOf(cc.best)) cc.best = c.r;
      });
    }
    if (raw.trip && typeof raw.trip === 'object' && typeof raw.trip.dest === 'string') {
      store.trip = {
        dest: raw.trip.dest,
        departAt: Number(raw.trip.departAt) || Date.now(),
        returnAt: Number(raw.trip.returnAt) || Date.now(),
        bento: !!raw.trip.bento,
        boostTiles: Number(raw.trip.boostTiles) || 0,
        streak: !!raw.trip.streak,
        lug: typeof raw.trip.lug === 'string' ? raw.trip.lug : '',
        gift: typeof raw.trip.gift === 'string' ? raw.trip.gift : '',
        plan: Array.isArray(raw.trip.plan) ? raw.trip.plan : [],
        rareBonus: Number(raw.trip.rareBonus) || 0,
        treat: raw.trip.treat ? 1 : 0,
        hurried: raw.trip.hurried ? 1 : 0,
        weather: WEATHER[raw.trip.weather] ? raw.trip.weather : '',
        advice: typeof raw.trip.advice === 'string' ? raw.trip.advice : '',
        charm: raw.trip.charm ? 1 : 0,
        askMissed: Number(raw.trip.askMissed) || 0,
      };
      if (!store.trip.plan.length) planLetters(store.trip);
    }
    if (typeof raw.bento === 'number') store.bento = Math.min(BENTO_CAP, Math.max(0, Math.floor(raw.bento)));
    if (typeof raw.lastDay === 'string') store.lastDay = raw.lastDay;
    if (raw.bag && typeof raw.bag === 'object') store.bag = raw.bag;
    if (Array.isArray(raw.pals)) {
      store.pals = raw.pals.filter(function (p) {
        return typeof p === 'string';
      });
    }
    if (typeof raw.usedKeys === 'number') store.usedKeys = raw.usedKeys;
    if (typeof raw.energyDay === 'string') store.energyDay = raw.energyDay;
    if (raw.stats && typeof raw.stats === 'object') {
      store.stats.trips = Number(raw.stats.trips) || 0;
      store.stats.boostTiles = Number(raw.stats.boostTiles) || 0;
    }
    if (raw.trinkets && typeof raw.trinkets === 'object') {
      store.trinkets = {};
      Object.keys(raw.trinkets).forEach(function (k) {
        var v = Number(raw.trinkets[k]) || 0;
        if (v > 0) store.trinkets[k] = v;
      });
    }
    if (raw.palCount && typeof raw.palCount === 'object') {
      store.palCount = {};
      Object.keys(raw.palCount).forEach(function (k) {
        var v = Number(raw.palCount[k]) || 0;
        if (v > 0) store.palCount[k] = v;
      });
    } else {
      // 老存档没有同行次数：已有的朋友先按 1 次起算
      store.pals.forEach(function (p) {
        store.palCount[p] = 1;
      });
    }
    // 1.6.0 来信 / 保底 / 行李 / 礼物
    if (Array.isArray(raw.letters)) {
      store.letters = raw.letters.filter(function (l) {
        return l && typeof l.txt === 'string';
      }).slice(-40);
    }
    if (raw.pity && typeof raw.pity === 'object') {
      store.pity = { c: Number(raw.pity.c) || 0, r: Number(raw.pity.r) || 0 };
    }
    if (typeof raw.luggage === 'string') store.luggage = raw.luggage;
    if (typeof raw.giftSel === 'string') store.giftSel = raw.giftSel;
    if (Number(raw.seenTips)) store.seenTips = 1;
    // 1.8.0 精神 / 心情 / 访客 / 桌上小物 / 叮嘱 / 护身符 / 行前提案
    if (raw.cat && typeof raw.cat === 'object') {
      store.cat.energy = Math.max(0, Math.min(100, Number(raw.cat.energy) >= 0 ? Number(raw.cat.energy) : 72));
      store.cat.mood = Math.max(0, Math.min(4, Number(raw.cat.mood) || 0));
      store.cat.day = typeof raw.cat.day === 'string' ? raw.cat.day : '';
    }
    if (raw.visits && typeof raw.visits === 'object') {
      store.visits = { now: null, log: [] };
      var rv = raw.visits.now;
      if (rv && typeof rv.pal === 'string' && Number(rv.until) > 0) {
        store.visits.now = {
          pal: rv.pal,
          city: typeof rv.city === 'string' ? rv.city : '',
          item: typeof rv.item === 'string' ? rv.item : '',
          at: Number(rv.at) || 0,
          until: Number(rv.until) || 0,
          dealt: rv.dealt ? 1 : 0,
        };
      }
      if (Array.isArray(raw.visits.log)) {
        store.visits.log = raw.visits.log
          .filter(function (x) {
            return x && typeof x.pal === 'string';
          })
          .slice(-30);
      }
    }
    if (typeof raw.desk === 'string') store.desk = raw.desk;
    if (typeof raw.advice === 'string') store.advice = raw.advice;
    if (typeof raw.charm === 'number') store.charm = Math.max(0, Math.min(9, Math.floor(raw.charm)));
    if (raw.given && typeof raw.given === 'object') {
      store.given = {};
      Object.keys(raw.given).forEach(function (k) {
        var v = Number(raw.given[k]) || 0;
        if (v > 0) store.given[k] = v;
      });
    }
    // 1.9.0 便当组装 / 菜谱册 / 特产图鉴
    if (Array.isArray(raw.bentoPick)) {
      store.bentoPick = raw.bentoPick.filter(function (x) {
        return typeof x === 'string';
      }).slice(0, 3);
    }
    if (Array.isArray(raw.bentoLast)) {
      store.bentoLast = raw.bentoLast.filter(function (x) {
        return typeof x === 'string';
      }).slice(0, 3);
    }
    if (raw.recipes && typeof raw.recipes === 'object') {
      store.recipes = {};
      Object.keys(raw.recipes).forEach(function (k) {
        var r = raw.recipes[k];
        if (!r || typeof r !== 'object') return;
        store.recipes[k] = { n: Number(r.n) || 0, first: Number(r.first) || 0 };
      });
    }
    if (raw.giftFirst && typeof raw.giftFirst === 'object') {
      store.giftFirst = {};
      Object.keys(raw.giftFirst).forEach(function (k) {
        var v = Number(raw.giftFirst[k]) || 0;
        if (v > 0) store.giftFirst[k] = v;
      });
    }
    if (raw.ui && typeof raw.ui === 'object') {
      if (raw.ui.bubble === false) state.bridgeBubble = false;
      if (raw.ui.dock === false) state.bridgeDock = false;
      if (raw.ui.sfx === false) state.sfx = false;
      if (raw.ui.letterNotify === true) state.letterNotify = true;
      if (raw.ui.inboxTab === 'cards' || raw.ui.inboxTab === 'letters') state.inboxTab = raw.ui.inboxTab;
      if (raw.ui.albumTab === 'wall' || raw.ui.albumTab === 'map' || raw.ui.albumTab === 'dex') state.albumTab = raw.ui.albumTab;
      if (raw.ui.moreOpen === true) state.moreOpen = true;
      if (raw.ui.bentoOpen === true) state.bentoOpen = true;
      if (raw.ui.tab) state.tab = raw.ui.tab;
      if (raw.ui.theme === 'night' || raw.ui.theme === 'day') state.theme = raw.ui.theme;
      if (raw.ui.wallFilter === 'all' || raw.ui.wallFilter === 'got' || raw.ui.wallFilter === 'todo') state.wallFilter = raw.ui.wallFilter;
    }
  }

  // ---------------- 存档导出 / 导入 ----------------

  var SAVE_SCHEMA = 'kurocat-travel-cat-save';

  function saveFileStem() {
    var d = new Date();
    var p2 = function (n) {
      return (n < 10 ? '0' : '') + n;
    };
    return 'kurocat-travel-' + d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate());
  }

  function savePayloadInner(obj) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
    if (obj.data && typeof obj.data === 'object' && !Array.isArray(obj.data)) return obj.data;
    if (Array.isArray(obj.cards) || (obj.bag && typeof obj.bag === 'object')) return obj;
    return null;
  }

  function countOfSave(d) {
    return Array.isArray(d && d.cards) ? d.cards.length : 0;
  }

  function exportSave() {
    var api = window.KuroSkill;
    var content = JSON.stringify(
      {
        schema: SAVE_SCHEMA,
        version: 3,
        exportedAt: new Date().toISOString(),
        catName: state.catName || '',
        data: snapshot(),
      },
      null,
      2
    );
    if (!api || !api.file || typeof api.file.saveText !== 'function') {
      showToast(t().saveNoApi);
      return;
    }
    try {
      api.file
        .saveText({
          title: t().saveExport,
          defaultName: saveFileStem() + '.json',
          extensions: ['json'],
          content: content,
        })
        .then(function (r) {
          if (r && r.cancelled) return;
          showToast(fmt(t().saveExported, { n: store.cards.length }));
        })
        .catch(function () {
          showToast(t().fail);
        });
    } catch (e) {
      showToast(t().fail);
    }
  }

  var pendingSave = null;
  var pendingSaveAt = 0;

  function resetStoreForImport() {
    store.cards = [];
    store.city = {};
    store.trip = null;
    store.bento = 0;
    store.lastDay = '';
    store.bag = {};
    store.pals = [];
    store.usedKeys = 0;
    store.energyDay = '';
    store.stats = { trips: 0, boostTiles: 0 };
    store.trinkets = {};
    store.palCount = {};
    store.letters = [];
    store.pity = { c: 0, r: 0 };
    store.luggage = '';
    store.giftSel = 'auto';
    store.given = {};
    store.seenTips = 0;
    // 1.9.0
    store.bentoPick = [];
    store.bentoLast = [];
    store.recipes = {};
    store.giftFirst = {};
  }

  function applyImportedSave(d) {
    var api = window.KuroSkill;
    if (api && api.storage && typeof api.storage.set === 'function') {
      try {
        api.storage.set('travel_before_import', snapshot());
      } catch (e) {}
    }
    resetStoreForImport();
    applyStored(d);
    render();
    persist();
    sfx.tick();
    showToast(fmt(t().saveImported, { n: store.cards.length }));
  }

  function importSave() {
    var api = window.KuroSkill;
    if (!api || !api.file || typeof api.file.pickText !== 'function') {
      showToast(t().saveNoApi);
      return;
    }
    // 第二步：已读过文件，再点一次确认覆盖
    if (pendingSave && Date.now() - pendingSaveAt < 20000) {
      var ready = pendingSave;
      pendingSave = null;
      pendingSaveAt = 0;
      applyImportedSave(ready);
      return;
    }
    try {
      api.file
        .pickText({ title: t().saveImport, extensions: ['json'] })
        .then(function (picked) {
          if (!picked || picked.cancelled || !picked.content) return;
          var parsed = null;
          try {
            parsed = JSON.parse(picked.content);
          } catch (e) {
            showToast(t().saveBad);
            return;
          }
          var d = savePayloadInner(parsed);
          if (!d) {
            showToast(t().saveBad);
            return;
          }
          pendingSave = d;
          pendingSaveAt = Date.now();
          showToast(fmt(t().saveReadOk, { n: countOfSave(d) }));
        })
        .catch(function () {
          showToast(t().fail);
        });
    } catch (e) {
      showToast(t().fail);
    }
  }

  function rollDaily() {
    var today = todayIso();
    if (store.lastDay !== today) {
      store.lastDay = today;
      store.bento = Math.min(BENTO_CAP, (Number(store.bento) || 0) + 1);
    }
    if (store.energyDay !== today) {
      store.energyDay = today;
      store.usedKeys = 0;
    }
    persist();
  }

  function fmtClockHM(ts) {
    var dt = new Date(ts);
    var p = function (n) {
      return n < 10 ? '0' + n : '' + n;
    };
    return p(dt.getHours()) + ':' + p(dt.getMinutes());
  }

  function updateDock(force) {
    if (isAway()) {
      var zh = state.lang === 'zh';
      var prog = tripProgress();
      var progBucket = Math.floor(prog * 20);
      if (!force && bridge.supportsCountdown && (!bridge.supportsProgress || progBucket === bridge.lastProgressBucket)) {
        return;
      }
      bridge.lastProgressBucket = progBucket;
      var opt = {
        value: fmtClock(tripRemainMs() / 1000),
        unit: zh ? '剩' : 'left',
        accent: 'lime',
        tooltip: zh ? '点击回到旅行记' : 'Click to reopen',
        progress: prog,
      };
      if (bridge.supportsCountdown && store.trip && store.trip.returnAt > Date.now()) {
        opt.countdownTo = store.trip.returnAt;
        if (state.bridgeBubble) {
          opt.onFinishBubble = {
            icon: '✉️',
            title: t().bubbleTitle,
            sub: zh ? '带回了一张新明信片，点开拆信吧' : 'Brought back a new postcard — click to open',
            actionLabel: t().bubbleAction,
            accent: 'lime',
            ttlMs: 14000,
          };
        }
        opt.onFinishNext = {
          value: zh ? '到家啦' : 'Back!',
          unit: zh ? '拆信' : 'open',
          accent: 'amber',
          tooltip: zh ? '猫猫回来啦 · 点击拆明信片' : 'Cat is back · Click to open postcard',
        };
      }
      bridge.slot(opt);
    } else {
      bridge.lastProgressBucket = -1;
      var todayFest = festivalToday();
      var desk = state.bridgeDesk !== false && store.desk ? deskName() : '';
      bridge.slot({
        value: String(obtainedCount()) + '/' + DEST.length,
        unit: state.lang === 'zh' ? '册' : 'cards',
        badge: desk
          ? desk
          : todayFest
            ? todayFest.n
            : (state.lang === 'zh' ? '便当 ' : 'bento ') + store.bento,
        accent: desk ? 'amber' : todayFest ? 'amber' : 'violet',
        tooltip: desk
          ? fmt(t().hintDeskDock, { item: desk })
          : todayFest
            ? (state.lang === 'zh' ? '今天是' + todayFest.n + '，出门会遇到特别的事' : 'Special day: ' + todayFest.n)
            : state.lang === 'zh'
              ? '去送它出门 · 便当 ' + store.bento
              : 'Send the cat out',
      });
    }
  }

  // ---------------- 长按加速 ----------------

  var press = { holdTimer: null, repeat: null, count: 0, active: false };

  function pressStart(ev) {
    if (!isAway()) return;
    if (ev && ev.preventDefault) ev.preventDefault();
    if (press.active) return;
    press.active = true;
    press.count = 0;
    var b = $('btn-boost');
    if (b) b.className = 'btn btn-boost holding';
    sfx.whoosh(true);
    press.holdTimer = setTimeout(function () {
      if (doBoost()) press.count++;
      press.repeat = setInterval(function () {
        if (!isAway()) {
          pressEnd();
          return;
        }
        if (doBoost()) press.count++;
        if (availableTiles().tiles < 1) pressEnd();
      }, 700);
    }, 350);
  }

  function pressEnd() {
    if (!press.active) return;
    press.active = false;
    if (press.holdTimer) clearTimeout(press.holdTimer);
    if (press.repeat) clearInterval(press.repeat);
    press.holdTimer = null;
    press.repeat = null;
    var b = $('btn-boost');
    if (b) b.className = 'btn btn-boost';
    sfx.whoosh(false);
    if (press.count >= 3 && store.trip && !store.trip.streak) {
      store.trip.streak = true;
      showToast(t().streak + ' · +5%');
      persist();
    }
    press.count = 0;
  }

  // ---------------- 事件 ----------------

  function syncBridgeUI() {
    var b = $('toggle-bubble');
    var k = $('toggle-dock');
    var s = $('toggle-sfx');
    if (b) {
      b.className = 'mini' + (state.bridgeBubble ? ' is-on' : '');
      b.textContent = t().bubbleToggle;
    }
    if (k) {
      k.className = 'mini' + (state.bridgeDock ? ' is-on' : '');
      k.textContent = t().dockToggle;
    }
    var tDock = $('toggle-dock');
    if (tDock) {
      tDock.className = 'mini' + (state.bridgeDock ? ' is-on' : '');
      tDock.textContent = t().dockToggle;
    }
    var tDesk = $('toggle-desk');
    if (tDesk) {
      tDesk.className = 'mini' + (state.bridgeDesk ? ' is-on' : '');
      tDesk.textContent = t().deskToggle;
      tDesk.title = t().hintDeskToggle;
    }
    if (s) {
      s.className = 'mini' + (state.sfx ? ' is-on' : '');
      s.textContent = t().sound;
    }
    var ln = $('toggle-letter');
    if (ln) {
      ln.className = 'mini' + (state.letterNotify ? ' is-on' : '');
      ln.textContent = t().letterToggle;
    }
    var tp = $('toggle-tips');
    if (tp) tp.textContent = t().tipsAgain;
    var so = $('btn-save-out');
    if (so) so.textContent = t().saveExport;
    var si = $('btn-save-in');
    if (si) si.textContent = t().saveImport;
  }

  function bind() {
    var themeBtn = $('btn-theme');
    if (themeBtn) {
      themeBtn.addEventListener('click', function () {
        state.theme = state.theme === 'night' ? 'day' : 'night';
        applyTheme();
        persist();
        sfx.tick();
      });
    }

    var goBtn = $('btn-go');
    if (goBtn) {
      goBtn.addEventListener('click', function () {
        goOut(false);
      });
    }
    var bentoBtn = $('btn-go-bento');
    if (bentoBtn) {
      bentoBtn.addEventListener('click', function () {
        goOut(true);
      });
    }

    var boostBtn = $('btn-boost');
    if (boostBtn) {
      boostBtn.addEventListener('pointerdown', pressStart);
      boostBtn.addEventListener('pointerup', pressEnd);
      boostBtn.addEventListener('pointercancel', pressEnd);
      boostBtn.addEventListener('pointerleave', pressEnd);
    }

    var tabs = document.querySelectorAll('.tab');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].addEventListener('click', function (ev) {
        state.tab = ev.currentTarget.getAttribute('data-tab') || 'inbox';
        render();
        persist();
      });
    }

    // 1.6.0 信箱里的「明信片 / 途中来信」分段
    var subs = document.querySelectorAll('#inbox-subtabs .subtab');
    for (var si = 0; si < subs.length; si++) {
      subs[si].addEventListener('click', function (ev) {
        state.inboxTab = ev.currentTarget.getAttribute('data-sub') || 'cards';
        sfx.tick();
        render();
        persist();
      });
    }

    // 1.9.0 相册里的「收藏墙 / 特产图鉴」分段
    var asubs = document.querySelectorAll('#album-subtabs .subtab');
    for (var ai = 0; ai < asubs.length; ai++) {
      asubs[ai].addEventListener('click', function (ev) {
        state.albumTab = ev.currentTarget.getAttribute('data-asub') || 'wall';
        sfx.tick();
        render();
        persist();
      });
    }

    // 1.9.1 准备区折叠：默认只留去哪儿和便当
    var moreBtn = $('prep-more-btn');
    if (moreBtn) {
      moreBtn.addEventListener('click', function () {
        state.moreOpen = !state.moreOpen;
        sfx.tick();
        renderPrep();
        persist();
      });
    }

    var tLetter = $('toggle-letter');
    if (tLetter) {
      tLetter.addEventListener('click', function () {
        state.letterNotify = !state.letterNotify;
        syncBridgeUI();
        persist();
        if (state.letterNotify) petRemind(t().letterNotifyOn);
      });
    }

    var tDesk = $('toggle-desk');
    if (tDesk) {
      tDesk.addEventListener('click', function () {
        state.bridgeDesk = !state.bridgeDesk;
        syncBridgeUI();
        persist();
        updateDock(true);
      });
    }

    var okTips = $('btn-tips-ok');
    if (okTips) okTips.addEventListener('click', dismissTips);
    var tTips = $('toggle-tips');
    if (tTips) tTips.addEventListener('click', openTips);

    var sOut = $('btn-save-out');
    if (sOut) sOut.addEventListener('click', exportSave);
    var sIn = $('btn-save-in');
    if (sIn) sIn.addEventListener('click', importSave);

    var btnPng = $('btn-png');
    if (btnPng) {
      btnPng.addEventListener('click', function () {
        var newest = store.cards[store.cards.length - 1];
        if (!newest) {
          showToast(t().emptyMail);
          return;
        }
        exportCard(newest);
      });
    }

    var btnMonth = $('btn-month');
    if (btnMonth) {
      btnMonth.addEventListener('click', function () {
        exportReport();
      });
    }

    var btnMosaic = $('btn-mosaic');
    if (btnMosaic) btnMosaic.addEventListener('click', exportMosaic);
    var btnYear = $('btn-year');
    if (btnYear) btnYear.addEventListener('click', exportYear);
    hint($('btn-mosaic'), t().hintMosaic);
    hint($('btn-year'), t().hintYear);
    hint($('asub-map'), t().hintMap);
    var mapCv = $('map-canvas');
    if (mapCv) mapCv.addEventListener('click', onMapClick);

    var dClose = $('detail-close');
    if (dClose) dClose.addEventListener('click', closeDetail);
    var dBox = $('detail');
    if (dBox) {
      dBox.addEventListener('click', function (ev) {
        if (ev.target === dBox) closeDetail();
      });
    }
    var dSave = $('btn-detail-png');
    if (dSave) {
      dSave.addEventListener('click', function () {
        exportCard(state.detail);
      });
    }
    var dCopy = $('btn-detail-copy');
    if (dCopy) {
      dCopy.addEventListener('click', function () {
        copyCard(state.detail);
      });
    }

    var cClose = $('city-close');
    if (cClose) cClose.addEventListener('click', closeCity);
    var cBox = $('city');
    if (cBox) {
      cBox.addEventListener('click', function (ev) {
        if (ev.target === cBox) closeCity();
      });
    }

    var tb = $('toggle-bubble');
    if (tb) {
      tb.addEventListener('click', function () {
        state.bridgeBubble = !state.bridgeBubble;
        if (!state.bridgeBubble && bridge.bubble) {
          try {
            bridge.bubble.dismiss();
          } catch (e) {}
        }
        syncBridgeUI();
        persist();
        if (bridge.supportsCountdown && isAway()) {
          bridge.lastDockKey = '';
          updateDock(true);
        }
      });
    }
    var td = $('toggle-dock');
    if (td) {
      td.addEventListener('click', function () {
        state.bridgeDock = !state.bridgeDock;
        if (!state.bridgeDock) bridge.clear();
        syncBridgeUI();
        persist();
        if (state.bridgeDock) updateDock(true);
      });
    }
    var ts = $('toggle-sfx');
    if (ts) {
      ts.addEventListener('click', function () {
        state.sfx = !state.sfx;
        if (!state.sfx) sfx.whoosh(false);
        else sfx.tick();
        syncBridgeUI();
        persist();
      });
    }
    syncBridgeUI();
  }

  function tick() {
    if (store.trip && tripRemainMs() <= 0) {
      settleTrip(false, false);
      return;
    }
    if (isAway()) {
      letterTick();
      checkHelpTimeout();
      renderProgress();
      renderEnergy();
      var clock = $('countdown');
      if (clock) clock.textContent = fmtClock(tripRemainMs() / 1000);
      updateDock();
      return;
    }
    // 1.8.0：门口的朋友到点了、跨天补精神
    if (tickCatDay()) persist();
    var pend = visitPending();
    if (pend && Date.now() >= (Number(pend.at) || 0)) {
      var said = bridge.say({
        title: t().visitCome,
        sub: visitLine(pend),
        icon: '🐾',
        accent: 'rose',
        ttlMs: 12000,
      });
      if (!said && state.letterNotify) petRemind(t().visitCome);
      sfx.tick();
      renderVisit();
      updateDock(true);
    }
    var vNow = visitActive();
    if (vNow && !vNow.dealt && Number(vNow.until) - Date.now() < 3600000) {
      renderVisit();
    }
    if (store.visits.now && !vNow && Date.now() > (Number(store.visits.now.until) || 0)) {
      expireVisit(store.visits.now);
      renderVisit();
      updateDock(true);
    }
  }

  function loadCatImage(dataUrl) {
    return new Promise(function (resolve) {
      if (!dataUrl) {
        resolve(null);
        return;
      }
      var img = new Image();
      img.onload = function () {
        resolve(img);
      };
      img.onerror = function () {
        resolve(null);
      };
      img.src = dataUrl;
    });
  }

  function init() {
    bind();
    render();

    var api = window.KuroSkill;
    if (!api) {
      store.cards = [
        { id: 'd1', d: 'hangzhou', r: 'epic', t: Date.now() - 3600000, g: '龙井', p: '白鹭', e: 'postman', x: '一颗水果糖', w: 'dusk' },
        { id: 'd2', d: 'hangzhou', r: 'common', t: Date.now() - 7200000, g: '龙井', p: '', e: 'auntie', x: '两个橘子', w: 'noon' },
        { id: 'd3', d: 'hangzhou', r: 'rare', t: Date.now() - 86400000, g: '龙井', p: '', e: '', x: '一片压干的银杏叶', w: 'morning' },
        { id: 'd4', d: 'chengdu', r: 'common', t: Date.now() - 172800000, g: '盖碗茶', p: '', e: 'samecat', x: '', w: 'afternoon' },
        { id: 'd5', d: 'lhasa', r: 'legend', t: Date.now() - 259200000, g: '甜茶', p: '岩羊', e: '', x: '一根糖葫芦的木签', w: 'rain' },
        { id: 'd6', d: 'chengdu', r: 'rare', t: Date.now() - 432000000, g: '盖碗茶', p: '', e: '', x: '', w: 'rain', f: '冬至', fl: '这天白天最短，它早点回去了。' },
      ];
      store.cards.forEach(function (c) {
        var cc = cityOf(c.d);
        cc.count += 1;
        cc.last = Math.max(cc.last, c.t);
        cc.rar[c.r] = (cc.rar[c.r] || 0) + 1;
        if (!cc.best || RARITY_KEYS.indexOf(c.r) > RARITY_KEYS.indexOf(cc.best)) cc.best = c.r;
      });
      store.bag = { 龙井: 3, 盖碗茶: 1, 甜茶: 1 };
      store.pals = ['白鹭', '岩羊', '铃铛猫'];
      store.palCount = { 白鹭: 3, 岩羊: 1, 铃铛猫: 2 };
      store.trinkets = { 一颗水果糖: 1, 两个橘子: 1, '一片压干的银杏叶': 1, '一根糖葫芦的木签': 1 };
      store.bento = 2;
      store.bentoPick = ['龙井', '甜茶'];
      store.bentoLast = ['甜茶', '甜茶', '龙井'];
      store.recipes = {
        one: { n: 2, first: Date.now() - 86400000 },
        two: { n: 1, first: Date.now() - 43200000 },
        light: { n: 1, first: Date.now() - 7200000 },
      };
      store.giftFirst = {
        龙井: Date.now() - 6 * 86400000,
        盖碗茶: Date.now() - 2 * 86400000,
        甜茶: Date.now() - 86400000,
      };
      store.stats.trips = 5;
      store.cat = { energy: 54, mood: 3, day: todayIso() };
      store.charm = 1;
      store.desk = '一块被水磨圆的小石头';
      store.visits = {
        now: { pal: '白鹭', city: 'hangzhou', item: '一小枝干桂花', at: Date.now() - 3600000, until: Date.now() + 7200000, dealt: 0 },
        log: [{ pal: '岩羊', city: 'lhasa', item: '一枚磨旧的硬币', at: Date.now() - 86400000, ok: 1, way: 'water' }],
      };
      state.todayKeys = 2140;
      state.ready = true;
      render();
      return;
    }

    bridge.init(api);
    var chain = Promise.resolve();

    chain = chain
      .then(function () {
        if (typeof api.ready !== 'function') return null;
        return api.ready().catch(function () {
          return null;
        });
      })
      .then(function (info) {
        if (info && typeof info.locale === 'string') state.lang = info.locale.toLowerCase().indexOf('zh') === 0 ? 'zh' : 'en';
        if (api.pet && typeof api.pet.getMeta === 'function') {
          return api.pet.getMeta().catch(function () {
            return null;
          });
        }
        return null;
      })
      .then(function (meta) {
        if (meta) {
          if (typeof meta.catName === 'string') state.catName = meta.catName;
          if (typeof meta.locale === 'string') state.lang = meta.locale.toLowerCase().indexOf('zh') === 0 ? 'zh' : 'en';
        }
      })
      .then(function () {
        if (api.storage && typeof api.storage.get === 'function') {
          return api.storage
            .get('travel')
            .then(function (raw) {
              applyStored(raw);
              syncBridgeUI();
            })
            .catch(function () {});
        }
      })
      .then(function () {
        if (api.activity && typeof api.activity.getDay === 'function') {
          return api.activity
            .getDay(todayIso())
            .then(function (day) {
              if (day) state.todayKeys = Number(day.totalKeys) || 0;
            })
            .catch(function () {});
        }
      })
      .then(function () {
        if (api.pet && typeof api.pet.captureSnapshot === 'function') {
          var shot;
          try {
            shot = api.pet.captureSnapshot({ pose: 'current', width: 512, height: 512 });
          } catch (e) {
            shot = api.pet.captureSnapshot();
          }
          return Promise.resolve(shot)
            .then(function (snap) {
              if (snap && snap.dataUrl) {
                state.catSnap = snap.dataUrl;
                var img = $('cat-snap');
                var fb = $('cat-fallback');
                if (img) {
                  img.src = snap.dataUrl;
                  img.hidden = false;
                }
                if (fb) fb.hidden = true;
                return loadCatImage(snap.dataUrl);
              }
              return null;
            })
            .catch(function () {
              return null;
            });
        }
        return null;
      })
      .then(function (img) {
        if (img) state.catImg = img;
        rollDaily();
        if (store.trip && tripRemainMs() <= 0) settleTrip(false, false);
        if (api.on) {
          try {
            api.on('activity-tick', function (live) {
              if (live && (!live.date || live.date === todayIso())) {
                state.todayKeys = Number(live.totalKeys) || 0;
                if (isAway()) renderEnergy();
              }
            });
            api.on('pet-changed', function () {
              if (!api.pet || typeof api.pet.captureSnapshot !== 'function') return;
              var s2;
              try {
                s2 = api.pet.captureSnapshot({ pose: 'current', width: 512, height: 512 });
              } catch (e) {
                s2 = api.pet.captureSnapshot();
              }
              Promise.resolve(s2)
                .then(function (snap) {
                  if (snap && snap.dataUrl) {
                    return loadCatImage(snap.dataUrl).then(function (im) {
                      if (im) {
                        state.catImg = im;
                        render();
                      }
                    });
                  }
                  return null;
                })
                .catch(function () {});
            });
          } catch (e) {}
        }
        state.ready = true;
        render();
        updateDock();
        if (state.timer) clearInterval(state.timer);
        state.timer = setInterval(tick, 1000);
      });

    chain.catch(function () {
      state.ready = true;
      render();
    });
  }

  function handleWindowUnload() {
    if (!state.bridgeDock || !bridge.dock) return;
    if (isAway() && store.trip && store.trip.returnAt > Date.now()) {
      if (bridge.supportsCountdown) {
        updateDock(true);
      } else {
        var zh = state.lang === 'zh';
        var hm = fmtClockHM(store.trip.returnAt);
        bridge.lastDockKey = '';
        bridge.slot({
          value: hm,
          unit: zh ? '到家' : 'back',
          accent: 'lime',
          tooltip: zh ? '预计 ' + hm + ' 回家 · 点击回到旅行记' : 'Back at ' + hm + ' · Click to reopen',
        });
      }
    }
  }
  window.addEventListener('beforeunload', handleWindowUnload);
  window.addEventListener('pagehide', handleWindowUnload);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();