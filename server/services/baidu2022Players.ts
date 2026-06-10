import type { Player, PlayerPosition, RadarValues } from '../../shared/types.js';
import { players as localPlayers } from '../data/worldcupData.js';
import { getChinesePlayerName } from './playerChineseNames.js';
import { getPlayerRadar } from './playerRadarService.js';
import * as repo from '../db/repo.js';

const rosters: Record<string, string[]> = {
  qatar: ['萨德·西卜', '梅沙尔·巴沙姆', '优素福·哈桑', '佩德罗·米格尔', '阿卜杜勒卡里姆·哈桑', '塔里克·萨勒曼', '布瓦勒姆·胡希', '巴萨姆·拉维', '霍曼·艾哈迈德', '伊斯梅尔·穆罕默德', '穆萨布·霍德尔', '阿西姆·马迪博', '阿卜杜勒阿齐兹·哈特姆', '卡里姆·布迪亚夫', '阿里·阿萨达拉', '穆罕默德·瓦德', '萨利姆·哈伊里', '哈桑·海多斯', '阿克拉姆·阿菲夫', '阿尔莫埃兹·阿里', '穆罕默德·蒙塔里', '艾哈迈德·阿拉丁', '哈立德·穆尼尔', '纳伊夫·哈德拉米', '穆斯塔法·马沙尔', '贾西姆·贾贝尔'],
  ecuador: ['埃尔南·加林德斯', '亚历山大·多明格斯', '莫伊塞斯·拉米雷斯', '安赫洛·普雷西亚多', '菲利克斯·托雷斯', '皮耶罗·因卡皮耶', '佩尔维斯·埃斯图皮尼安', '罗伯特·阿尔沃莱达', '杰克逊·波罗索', '迭戈·帕拉西奥斯', '威廉·帕乔', '卡洛斯·格鲁埃索', '莫伊塞斯·凯塞多', '阿兰·弗朗哥', '何塞·西富恩特斯', '杰赫格森·门德斯', '贡萨洛·普拉塔', '罗马里奥·伊瓦拉', '安赫尔·梅纳', '艾尔顿·普雷西亚多', '杰里米·萨米恩托', '凯文·罗德里格斯', '恩纳·瓦伦西亚', '迈克尔·埃斯特拉达', '焦尔卡埃夫·雷亚斯科', '安赫尔·普雷西亚多'],
  senegal: ['爱德华·门迪', '阿尔弗雷德·戈米斯', '塞尼·迪昂', '卡利杜·库利巴利', '阿卜杜·迪亚洛', '优素福·萨巴利', '福代·巴洛-图雷', '伊斯梅尔·雅各布斯', '帕普·阿布·西塞', '福尔莫塞·门迪', '穆萨·恩迪亚耶', '南帕利斯·门迪', '伊德里萨·盖耶', '帕普·盖耶', '帕普·马塔尔·萨尔', '切库·库亚特', '穆斯塔法·纳梅', '克雷潘·迪亚塔', '伊利曼·恩迪亚耶', '伊斯梅拉·萨尔', '布拉耶·迪亚', '法马拉·迪耶迪乌', '尼古拉斯·杰克逊', '班巴·迪昂', '福德·巴洛', '萨迪奥·马内'],
  netherlands: ['安德里斯·诺珀特', '贾斯廷·拜洛', '雷姆科·帕斯费尔', '维吉尔·范戴克', '马泰斯·德利赫特', '内森·阿克', '邓弗里斯', '戴利·布林德', '尤里恩·廷贝尔', '斯特凡·德弗赖', '泰雷尔·马拉西亚', '杰里米·弗林蓬', '弗伦基·德容', '德容恩', '蒂恩·库普梅纳斯', '哈维·西蒙斯', '肯尼斯·泰勒', '戴维·克拉森', '史蒂文·贝尔豪斯', '科迪·加克波', '孟菲斯·德佩', '史蒂文·贝尔温', '卢克·德容', '韦霍斯特', '诺阿·朗', '文森特·扬森'],
  england: ['乔丹·皮克福德', '尼克·波普', '阿龙·拉姆斯代尔', '凯尔·沃克', '基兰·特里皮尔', '约翰·斯通斯', '哈里·马奎尔', '埃里克·戴尔', '卢克·肖', '特伦特·亚历山大-阿诺德', '本·怀特', '康纳·考迪', '德克兰·赖斯', '乔丹·亨德森', '梅森·芒特', '卡尔文·菲利普斯', '康纳·加拉格尔', '裘德·贝林厄姆', '菲尔·福登', '布卡约·萨卡', '拉希姆·斯特林', '杰克·格拉利什', '马库斯·拉什福德', '詹姆斯·麦迪逊', '哈里·凯恩', '卡勒姆·威尔逊'],
  iran: ['阿里雷扎·贝兰万德', '阿米尔·阿贝德扎德', '侯赛因·侯赛尼', '佩亚姆·尼亚兹曼德', '拉明·雷扎扬', '莫尔特扎·普拉利甘吉', '侯赛因·卡纳尼', '米拉德·穆罕默迪', '埃赫桑·哈吉萨菲', '萨德吉·莫哈拉米', '鲁兹贝赫·切什米', '马吉德·侯赛尼', '艾哈迈德·努罗拉希', '赛义德·埃扎托拉希', '阿里·卡里米', '瓦希德·阿米里', '阿里·戈利扎德', '萨曼·戈多斯', '梅赫迪·塔雷米', '萨达尔·阿兹蒙', '卡里姆·安萨里法德', '阿里雷扎·贾汉巴赫什', '迈赫迪·托拉比', '阿布法兹尔·贾拉利', '沙贾·哈利勒扎德', '丹尼尔·埃斯马伊利法尔'],
  usa: ['马特·特纳', '伊桑·霍瓦斯', '肖恩·约翰逊', '塞尔吉尼奥·德斯特', '安托尼·罗宾逊', '蒂姆·里姆', '沃克·齐默曼', '阿龙·朗', '卡梅隆·卡特-维克斯', '沙克·穆尔', '乔·斯卡利', '德安德烈·耶德林', '泰勒·亚当斯', '韦斯顿·麦肯尼', '尤努斯·穆萨', '凯利恩·阿科斯塔', '卢卡·德拉托雷', '布伦登·阿伦森', '乔瓦尼·雷纳', '克里斯蒂安·普利西奇', '蒂莫西·维阿', '乔丹·莫里斯', '赫苏斯·费雷拉', '哈吉·赖特', '乔什·萨金特', '克里斯蒂安·罗尔丹'],
  wales: ['韦恩·亨内西', '丹尼·沃德', '亚当·戴维斯', '本·戴维斯', '乔·罗登', '克里斯·梅菲姆', '康纳·罗伯茨', '内科·威廉姆斯', '克里斯·冈特', '伊桑·阿姆帕杜', '汤姆·洛基尔', '本·卡班戈', '乔·阿伦', '阿隆·拉姆塞', '哈里·威尔逊', '丹尼尔·詹姆斯', '乔尼·威廉姆斯', '马修·史密斯', '乔·莫雷尔', '迪伦·莱维特', '鲁宾·科尔威尔', '加雷斯·贝尔', '基弗·穆尔', '布伦南·约翰逊', '马克·哈里斯', '索尔巴·托马斯'],
  argentina: ['埃米利亚诺·马丁内斯', '赫罗尼莫·鲁利', '弗朗哥·阿尔马尼', '莫利纳', '蒙铁尔', '克里斯蒂安·罗梅罗', '奥塔门迪', '利桑德罗·马丁内斯', '佩泽拉', '塔利亚菲科', '阿库尼亚', '帕雷德斯', '德保罗', '恩佐·费尔南德斯', '麦卡利斯特', '吉多·罗德里格斯', '帕拉西奥斯', '亚历杭德罗·戈麦斯', '迪马利亚', '利昂内尔·梅西', '劳塔罗·马丁内斯', '朱利安·阿尔瓦雷斯', '迪巴拉', '安赫尔·科雷亚', '蒂亚戈·阿尔马达', '华金·科雷亚'],
  'saudi-arabia': ['穆罕默德·奥韦斯', '穆罕默德·鲁巴伊', '纳瓦夫·阿奇迪', '苏丹·加纳姆', '阿卜杜勒伊拉·阿姆里', '阿里·布莱希', '亚西尔·沙赫拉尼', '穆罕默德·布赖克', '哈桑·坦巴克蒂', '阿卜杜拉·马杜', '沙特·阿卜杜勒哈米德', '萨勒曼·法拉吉', '穆罕默德·卡努', '阿卜杜拉·奥泰夫', '纳赛尔·多萨里', '阿卜杜勒拉赫曼·奥布德', '阿里·哈桑', '萨米·纳吉', '哈坦·巴赫布里', '萨勒姆·多萨里', '法赫德·穆瓦拉德', '菲拉斯·布赖坎', '海赛姆·阿西里', '萨利赫·谢赫里', '纳瓦夫·阿比德', '里亚德·沙拉希利'],
  mexico: ['吉列尔莫·奥乔亚', '阿尔弗雷多·塔拉韦拉', '鲁道夫·科塔', '豪尔赫·桑切斯', '凯文·阿尔瓦雷斯', '内斯托尔·阿劳霍', '埃克托·莫雷诺', '塞萨尔·蒙特斯', '赫拉多·阿特亚加', '赫苏斯·加利亚多', '约翰·巴斯克斯', '埃德松·阿尔瓦雷斯', '埃克托·埃雷拉', '路易斯·查韦斯', '卡洛斯·罗德里格斯', '路易斯·罗莫', '安德烈斯·瓜尔达多', '奥尔贝林·皮内达', '乌列尔·安图纳', '希尔文·洛萨诺', '亚历克西斯·维加', '罗伯托·阿尔瓦拉多', '亨利·马丁', '劳尔·希门尼斯', '罗赫利奥·富内斯·莫里', '埃里克·古铁雷斯'],
  poland: ['沃伊切赫·什琴斯尼', '卢卡什·斯科鲁普斯基', '巴尔托洛梅伊·德龙戈夫斯基', '扬·贝德纳雷克', '卡米尔·格利克', '马蒂·卡什', '巴尔托什·贝雷申斯基', '雅库布·基维奥尔', '阿图尔·延杰伊奇克', '罗伯特·古姆尼', '尼古拉·扎莱夫斯基', '克里斯蒂安·别利克', '格热戈日·克雷霍维亚克', '彼得·泽林斯基', '塞巴斯蒂安·希曼斯基', '普热梅斯瓦夫·弗兰科夫斯基', '卡米尔·格罗西茨基', '达米安·希曼斯基', '雅库布·卡明斯基', '米哈尔·斯科拉斯', '罗伯特·莱万多夫斯基', '阿尔卡迪乌什·米利克', '克日什托夫·皮亚特克', '卡罗尔·希维德尔斯基', '卡米尔·约兹维亚克', '西蒙·茹尔科夫斯基'],
  france: ['雨果·洛里', '阿方斯·阿雷奥拉', '史蒂夫·曼丹达', '瓦拉内', '孔德', '萨利巴', '于帕梅卡诺', '科纳特', '卢卡斯·埃尔南德斯', '特奥·埃尔南德斯', '帕瓦尔', '卡马文加', '琼阿梅尼', '拉比奥', '韦勒图', '贡多齐', '优素福·福法纳', '格列兹曼', '基利安·姆巴佩', '吉鲁', '登贝莱', '科曼', '马库斯·图拉姆', '穆阿尼', '本泽马', '恩昆库'],
  australia: ['马修·瑞安', '安德鲁·雷德梅恩', '丹尼·武科维奇', '阿齐兹·贝希奇', '米洛斯·德格内克', '纳撒尼尔·阿特金森', '凯·罗尔斯', '哈里·苏塔', '弗兰·卡拉契奇', '托马斯·邓', '乔尔·金', '基努·巴库斯', '杰克逊·欧文', '阿隆·穆伊', '莱利·麦格里', '卡梅隆·德夫林', '阿伊丁·赫鲁斯蒂奇', '康纳·梅特卡夫', '马丁·博伊尔', '马修·莱基', '克雷格·古德温', '米切尔·杜克', '杰米·麦克拉伦', '加朗·库奥尔', '杰森·卡明斯', '阿维尔·马比尔'],
  denmark: ['卡斯帕·舒梅切尔', '奥利弗·克里斯滕森', '弗雷德里克·荣诺夫', '安德烈亚斯·克里斯滕森', '西蒙·克亚尔', '约阿希姆·安德森', '约阿基姆·梅勒', '拉斯穆斯·克里斯滕森', '维克托·尼尔森', '丹尼尔·瓦斯', '亚历山大·巴', '托马斯·德莱尼', '皮埃尔-埃米尔·霍伊别尔', '克里斯蒂安·埃里克森', '马蒂亚斯·延森', '克里斯蒂安·诺尔高', '米克尔·达姆斯高', '安德烈亚斯·斯科夫·奥尔森', '杰斯佩·林德斯特伦', '马丁·布雷思韦特', '卡斯帕·多尔贝格', '安德烈亚斯·科内柳斯', '尤素夫·波尔森', '乔纳斯·温德', '罗伯特·斯科夫', '菲利普·比林'],
  tunisia: ['艾曼·达门', '贝希尔·本·赛义德', '穆埃兹·哈桑', '迪伦·布龙', '亚辛·梅里亚', '蒙塔萨尔·塔尔比', '阿里·阿卜迪', '穆罕默德·德拉格尔', '瓦吉迪·凯赫里达', '纳德尔·甘德里', '比莱勒·伊法', '费尔贾尼·萨西', '埃利耶斯·斯希里', '艾萨·莱杜尼', '穆罕默德·阿里·本·拉姆丹', '加伊勒内·沙拉利', '汉尼拔·梅布里', '瓦赫比·哈兹里', '优素福·姆萨克尼', '纳伊姆·斯利蒂', '塔哈·亚辛·赫尼西', '伊萨姆·杰巴利', '赛义夫丁·贾齐里', '安尼斯·本·苏莱曼', '阿里·马卢勒', '莫尔塔达·本·瓦尼斯'],
  spain: ['乌奈·西蒙', '罗伯特·桑切斯', '大卫·拉亚', '卡瓦哈尔', '阿斯皮利奎塔', '埃里克·加西亚', '拉波尔特', '保·托雷斯', '雨果·吉利亚蒙', '阿尔巴', '巴尔德', '罗德里', '布斯克茨', '科克', '加维', '佩德里', '索莱尔', '马科斯·略伦特', '奥尔莫', '费兰·托雷斯', '尼科·威廉姆斯', '阿森西奥', '萨拉维亚', '莫拉塔', '耶雷米·皮诺', '安苏·法蒂'],
  'costa-rica': ['凯洛尔·纳瓦斯', '埃斯特万·阿尔瓦拉多', '帕特里克·塞凯拉', '丹尼尔·查孔', '胡安·巴勃罗·巴尔加斯', '凯瑟·富勒', '奥斯卡·杜阿尔特', '布赖恩·奥维多', '弗朗西斯科·卡尔沃', '卡洛斯·马丁内斯', '肯达尔·沃斯顿', '罗纳德·马塔里塔', '塞尔索·博尔赫斯', '杰维松·本内特', '布赖恩·鲁伊斯', '热尔松·托雷斯', '尤斯汀·萨拉斯', '叶尔钦·特赫达', '布兰登·阿吉莱拉', '道格拉斯·洛佩斯', '罗安·威尔逊', '安东尼·埃尔南德斯', '阿尔瓦罗·萨莫拉', '安东尼·孔特雷拉斯', '约翰·贝内加斯', '乔尔·坎贝尔'],
  germany: ['曼努埃尔·诺伊尔', '马克-安德烈·特尔施特根', '凯文·特拉普', '安东尼奥·吕迪格', '尼克拉斯·聚勒', '马蒂亚斯·金特尔', '蒂洛·科雷尔', '大卫·劳姆', '克里斯蒂安·京特尔', '阿梅尔·贝拉-科沙', '尼科·施洛特贝克', '约书亚·基米希', '莱昂·戈雷茨卡', '伊尔凯·京多安', '贾马尔·穆西亚拉', '托马斯·穆勒', '马里奥·格策', '尤利安·布兰特', '凯·哈弗茨', '勒鲁瓦·萨内', '塞尔日·格纳布里', '卡里姆·阿德耶米', '尼克拉斯·菲尔克鲁格', '尤素法·穆科科', '乔纳斯·霍夫曼', '卢卡斯·克洛斯特曼'],
  japan: ['川岛永嗣', '山根视来', '谷口彰悟', '板仓滉', '长友佑都', '远藤航', '柴崎岳', '堂安律', '三笘薰', '南野拓实', '久保建英', '权田修一', '守田英正', '伊东纯也', '镰田大地', '富安健洋', '田中碧', '浅野拓磨', '酒井宏树', '中山雄太', '上田绮世', '吉田麻也', '丹尼尔·施密特', '相马勇纪', '前田大然', '伊藤洋辉'],
  belgium: ['蒂博·库尔图瓦', '西蒙·米尼奥莱', '科恩·卡斯特尔斯', '扬·维尔通亨', '托比·阿尔德韦雷尔德', '阿图尔·泰特', '蒂莫西·卡斯塔涅', '托马斯·默尼耶', '莱安德罗·登东克尔', '沃特·费斯', '泽诺·德巴斯特', '凯文·德布劳内', '阿克塞尔·维特塞尔', '尤里·蒂勒曼斯', '阿马杜·奥纳纳', '汉斯·瓦纳肯', '亚尼克·卡拉斯科', '索尔根·阿扎尔', '埃登·阿扎尔', '德里斯·默滕斯', '罗梅卢·卢卡库', '米希·巴舒亚伊', '查尔斯·德凯特拉雷', '莱昂德罗·特罗萨德', '杰里米·多库', '洛伊斯·奥蓬达'],
  canada: ['米兰·博扬', '戴恩·圣克莱尔', '詹姆斯·潘特米斯', '阿利斯泰尔·约翰斯顿', '斯蒂文·维托里亚', '卡迈勒·米勒', '萨姆·阿德库格贝', '里奇·拉里亚', '乔尔·沃特曼', '德里克·科尼利厄斯', '阿方索·戴维斯', '斯蒂芬·欧斯塔基奥', '阿蒂巴·哈钦森', '乔纳森·奥索里奥', '萨缪尔·皮耶特', '马克-安东尼·卡耶', '伊斯梅尔·科内', '利亚姆·米勒', '塔容·布坎南', '乔纳森·戴维', '赛尔·拉林', '卢卡斯·卡瓦利尼', '伊克·乌格博', '朱尼尔·霍伊莱特', '利亚姆·弗雷泽', '大卫·沃瑟斯庞'],
  morocco: ['亚辛·布努', '穆尼尔·穆罕默迪', '艾哈迈德·雷达·塔格诺提', '阿什拉夫·哈基米', '努赛尔·马兹拉维', '罗曼·赛斯', '纳耶夫·阿格尔德', '阿什拉夫·达里', '巴德尔·贝农', '叶海亚·阿蒂亚特-阿拉', '贾瓦德·亚米克', '索菲扬·阿姆拉巴特', '阿泽丁·乌纳希', '塞利姆·阿马拉', '阿卜杜勒哈米德·萨比里', '比拉尔·汉努斯', '叶海亚·贾布兰', '哈基姆·齐耶赫', '索菲亚纳·布法尔', '优素福·恩内斯里', '阿卜杜拉扎克·哈姆达拉', '瓦利德·谢迪拉', '阿布德·埃扎尔祖利', '扎卡里亚·阿布赫拉勒', '伊利亚斯·切尔', '阿明·哈里特'],
  croatia: ['多米尼克·利瓦科维奇', '伊沃·格尔比奇', '伊维察·伊武希奇', '多马戈伊·维达', '德扬·洛夫伦', '约什科·格瓦迪奥尔', '博尔纳·索萨', '约西普·尤拉诺维奇', '博尔娜·巴里希奇', '约西普·舒塔洛', '马丁·埃尔利奇', '约西普·斯坦尼希奇', '卢卡·莫德里奇', '马塞洛·布罗佐维奇', '马特奥·科瓦契奇', '马里奥·帕沙利奇', '尼科拉·弗拉希奇', '洛夫罗·马耶尔', '克里斯蒂扬·亚基奇', '伊万·佩里西奇', '安德烈·克拉马里奇', '布鲁诺·佩特科维奇', '米斯拉夫·奥尔希奇', '安特·布迪米尔', '马尔科·利瓦亚', '卢卡·苏契奇'],
  brazil: ['阿利松·贝克尔', '埃德森', '韦弗顿', '达尼洛', '蒂亚戈·席尔瓦', '马尔基尼奥斯', '亚历克斯·桑德罗', '阿莱士·特莱斯', '埃德尔·米利唐', '布雷默', '丹尼·阿尔维斯', '卡塞米罗', '法比尼奥', '弗雷德', '布鲁诺·吉马良斯', '卢卡斯·帕奎塔', '埃弗顿·里贝罗', '内马尔', '维尼修斯', '拉菲尼亚', '理查利森', '热苏斯', '安东尼', '罗德里戈', '佩德罗', '马丁内利'],
  serbia: ['万尼亚·米林科维奇-萨维奇', '普雷德拉格·拉伊科维奇', '马尔科·德米特罗维奇', '尼古拉·米伦科维奇', '斯特拉希尼亚·帕夫洛维奇', '斯特凡·米特罗维奇', '米洛什·韦利科维奇', '菲利普·姆拉德诺维奇', '斯尔詹·巴比奇', '内马尼亚·古德利', '萨沙·卢基奇', '谢尔盖·米林科维奇-萨维奇', '内马尼亚·马克西莫维奇', '伊万·伊利奇', '菲利普·科斯蒂奇', '安德里亚·日夫科维奇', '达尔科·拉佐维奇', '杜尚·塔迪奇', '杜尚·弗拉霍维奇', '亚历山大·米特罗维奇', '卢卡·约维奇', '内马尼亚·拉多尼奇', '菲利普·久里契奇', '马尔科·格鲁伊奇', '乌罗什·拉契奇', '斯特凡·拉契奇'],
  switzerland: ['扬·索默', '格雷戈尔·科贝尔', '菲利普·科恩', '里卡多·罗德里格斯', '曼努埃尔·阿坎吉', '尼科·埃尔维迪', '法比安·沙尔', '西尔万·威德默', '埃莱伊·科默特', '埃迪米尔森·费尔南德斯', '凯文·姆巴布', '格拉尼特·扎卡', '雷莫·弗罗伊勒', '丹尼斯·扎卡里亚', '米歇尔·埃比舍尔', '法比安·里德尔', '阿尔登·贾沙里', '杰尔丹·沙奇里', '鲁本·巴尔加斯', '雷纳托·斯特芬', '诺阿·奥卡福', '布雷尔·恩博洛', '哈里斯·塞费罗维奇', '克里斯蒂安·法斯纳赫特', '阿尔比安·阿耶蒂', '法比安·弗雷'],
  cameroon: ['安德烈·奥纳纳', '德维斯·埃帕西', '西蒙·恩加潘杜恩布', '尼古拉·恩库卢', '让-夏尔·卡斯特莱托', '努胡·托洛', '柯林斯·法伊', '奥利维耶·姆拜佐', '恩佐·埃博斯', '克里斯托弗·伍', '让·奥纳纳', '安德烈-弗兰克·赞博·安吉萨', '马丁·洪拉', '皮埃尔·昆德', '盖尔·翁杜亚', '奥利维耶·恩查姆', '萨穆埃尔·古埃', '埃里克·马克西姆·舒波-莫廷', '文森特·阿布巴卡尔', '卡尔·托科·埃卡姆比', '布赖恩·姆贝乌莫', '乔治-凯文·恩库杜', '克里斯蒂安·巴索戈', '尼古拉·穆米·恩加马勒', '苏艾布·马鲁', '热罗姆·恩戈姆'],
  portugal: ['迪奥戈·科斯塔', '鲁伊·帕特里西奥', '若泽·萨', '佩佩', '鲁本·迪亚斯', '若昂·坎塞洛', '努诺·门德斯', '达尼洛·佩雷拉', '迪奥戈·达洛特', '安东尼奥·席尔瓦', '拉斐尔·格雷罗', '威廉·卡瓦略', '鲁本·内维斯', '布鲁诺·费尔南德斯', '贝尔纳多·席尔瓦', '若昂·马里奥', '马特乌斯·努内斯', '维蒂尼亚', '奥塔维奥', '克里斯蒂亚诺·罗纳尔多', '若昂·菲利克斯', '拉斐尔·莱奥', '安德烈·席尔瓦', '贡萨洛·拉莫斯', '里卡多·奥尔塔', '若昂·帕利尼亚'],
  ghana: ['劳伦斯·阿蒂-齐吉', '阿卜杜勒·马纳夫·努鲁丁', '易卜拉欣·丹拉德', '丹尼斯·奥多伊', '塔里克·兰普泰', '穆罕默德·萨利苏', '亚历山大·吉库', '丹尼尔·阿马泰', '吉德昂·门萨', '巴巴·拉赫曼', '阿利杜·塞杜', '托马斯·帕尔特伊', '穆罕默德·库杜斯', '萨利斯·阿卜杜勒·萨amed', '埃利沙·奥乌苏', '丹尼尔-科菲·基耶雷', '安德烈·阿尤', '乔丹·阿尤', '伊纳基·威廉姆斯', '奥斯曼·布卡里', '安托万·塞梅尼奥', '卡马尔丁·苏莱马纳', '丹尼尔·阿弗里耶', '阿卜杜勒·法塔乌·伊萨哈库', '卡迈尔·索瓦', '兰斯福德-耶博阿·科宁斯多弗'],
  uruguay: ['费尔南多·穆斯莱拉', '塞尔希奥·罗切特', '塞巴斯蒂安·索萨', '迭戈·戈丁', '何塞·希门尼斯', '塞巴斯蒂安·科茨', '罗纳德·阿劳霍', '马丁·卡塞雷斯', '马蒂亚斯·奥利维拉', '吉列尔莫·巴雷拉', '马蒂亚斯·比尼亚', '卢卡斯·托雷拉', '马蒂亚斯·贝西诺', '罗德里戈·本坦库尔', '费德里科·巴尔韦德', '曼努埃尔·乌加特', '乔尔吉安·德阿拉斯卡埃塔', '尼古拉斯·德拉克鲁斯', '法昆多·佩利斯特里', '阿古斯丁·卡诺比奥', '达尔文·努涅斯', '路易斯·苏亚雷斯', '埃丁森·卡瓦尼', '马克西·戈麦斯', '法昆多·托雷斯', '布赖恩·罗德里格斯'],
  'south-korea': ['金承奎', '赵贤祐', '宋范根', '金玟哉', '金英权', '权敬原', '金太焕', '金珍洙', '洪喆', '尹钟奎', '金纹奂', '金周成', '郑又荣', '黄仁范', '白昇浩', '李在城', '权昶勋', '孙准浩', '郑优营', '李刚仁', '孙兴慜', '黄喜灿', '黄义助', '曹圭成', '罗相浩', '宋敏圭'],
};

const positionByIndex = (index: number): PlayerPosition => {
  if (index < 3) return 'GK';
  if (index < 11) return 'DF';
  if (index < 19) return 'MF';
  return 'FW';
};

const radarByPosition = (_position: PlayerPosition, _name: string): RadarValues | undefined => {
  return undefined;
};

const normalizeName = (name: string) => name.replace(/[·\s-]/g, '').toLowerCase();

const FIFA_2022_SEASON_ID = '255711';
const FIFA_COMPETITION_ID = '17';
const FIFA_2022_MATCHES_URL = `https://api.fifa.com/api/v3/calendar/matches?language=en&count=100&idCompetition=${FIFA_COMPETITION_ID}&idSeason=${FIFA_2022_SEASON_ID}`;
const FIFA_2022_PLAYER_STATS_URL = `https://api.fifa.com/api/v3/statistics/players/goals?language=en&idCompetition=${FIFA_COMPETITION_ID}&idSeason=${FIFA_2022_SEASON_ID}`;

const teamSlugByFifaName: Record<string, string> = {
  Qatar: 'qatar',
  Ecuador: 'ecuador',
  Senegal: 'senegal',
  Netherlands: 'netherlands',
  England: 'england',
  'IR Iran': 'iran',
  USA: 'usa',
  Wales: 'wales',
  Argentina: 'argentina',
  'Saudi Arabia': 'saudi-arabia',
  Mexico: 'mexico',
  Poland: 'poland',
  France: 'france',
  Australia: 'australia',
  Denmark: 'denmark',
  Tunisia: 'tunisia',
  Spain: 'spain',
  'Costa Rica': 'costa-rica',
  Germany: 'germany',
  Japan: 'japan',
  Belgium: 'belgium',
  Canada: 'canada',
  Morocco: 'morocco',
  Croatia: 'croatia',
  Brazil: 'brazil',
  Serbia: 'serbia',
  Switzerland: 'switzerland',
  Cameroon: 'cameroon',
  Portugal: 'portugal',
  Ghana: 'ghana',
  Uruguay: 'uruguay',
  'Korea Republic': 'south-korea',
};

type FifaLocalized = Array<{ Locale: string; Description: string }>;
type FifaTeam = { IdTeam: string; TeamName?: FifaLocalized };
type FifaMatch = { Home: FifaTeam; Away: FifaTeam };
type FifaStatistic = { Type: number; Value: number };
type FifaPlayerStat = { IdPlayer: string; Statistic: FifaStatistic[] };
type FifaSquadPlayer = {
  IdPlayer: string;
  JerseyNum?: number;
  PlayerName?: FifaLocalized;
  Position?: number;
};
type FifaSquad = {
  IdTeam: string;
  Players?: FifaSquadPlayer[];
};

let fifaCache: { checkedAt: number; players: Player[] } | null = null;
let fifaCachePromise: Promise<Player[]> | null = null;

const fifaHeaders = {
  'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/125 Safari/537.36',
  accept: 'application/json',
};

const localized = (items?: FifaLocalized) => items?.find((item) => item.Locale === 'en-GB')?.Description ?? items?.[0]?.Description ?? '';

const formatOfficialName = (name: string) => name
  .replace(/\s+/g, ' ')
  .trim()
  .toLowerCase()
  .replace(/(^|[\s-])([a-z])/g, (_match, prefix: string, letter: string) => `${prefix}${letter.toUpperCase()}`);

const positionFromFifa = (position?: number): PlayerPosition => {
  if (position === 0) return 'GK';
  if (position === 1) return 'DF';
  if (position === 2) return 'MF';
  return 'FW';
};

const statValue = (stats: FifaStatistic[] | undefined, type: number) => stats?.find((stat) => stat.Type === type)?.Value ?? 0;

async function readSavedFifaPlayers() {
  const cached = await repo.getPlayerCache(2022, 'fifa');
  if (!cached) return undefined;
  const players = cached as Player[];
  return players.length >= 700 ? players : undefined;
}

async function writeSavedFifaPlayers(players: Player[]) {
  await repo.savePlayerCache('players-2022-fifa', 2022, 'fifa', players);
}

async function fetchJson<T>(url: string, retries = 2): Promise<T> {
  try {
    const response = await fetch(url, { headers: fifaHeaders });
    if (!response.ok) throw new Error(`FIFA API ${response.status}: ${url}`);
    return response.json() as Promise<T>;
  } catch (error) {
    if (retries <= 0) throw error;
    await new Promise((resolve) => {
      setTimeout(resolve, 500);
    });
    return fetchJson<T>(url, retries - 1);
  }
}

async function loadFifa2022Players() {
  const now = Date.now();
  if (fifaCache && now - fifaCache.checkedAt < 1000 * 60 * 60 * 6) return fifaCache.players;
  const savedPlayers = await readSavedFifaPlayers();
  if (savedPlayers) {
    const stripped = stripTemplateRadar(savedPlayers);
    const enhanced = await enhanceRadarFromCache(stripped);
    fifaCache = { checkedAt: now, players: enhanced };
    return enhanced;
  }
  if (fifaCachePromise) return fifaCachePromise;

  fifaCachePromise = (async () => {
    const [matchesData, statsData] = await Promise.all([
      fetchJson<{ Results: FifaMatch[] }>(FIFA_2022_MATCHES_URL),
      fetchJson<{ AggregatedPlayerStats: FifaPlayerStat[] }>(FIFA_2022_PLAYER_STATS_URL),
    ]);
    const statByPlayerId = new Map(statsData.AggregatedPlayerStats.map((item) => [item.IdPlayer, item.Statistic]));
    const teamIds = new Map<string, string>();

    matchesData.Results.forEach((match) => {
      [match.Home, match.Away].forEach((team) => {
        const slug = teamSlugByFifaName[localized(team.TeamName)];
        if (slug) teamIds.set(team.IdTeam, slug);
      });
    });

    const squads: FifaSquad[] = [];
    for (const idTeam of teamIds.keys()) {
      squads.push(await fetchJson<FifaSquad>(`https://api.fifa.com/api/v3/teams/${idTeam}/squad?language=en&idCompetition=${FIFA_COMPETITION_ID}&idSeason=${FIFA_2022_SEASON_ID}`));
    }

    const players = squads.flatMap((squad) => {
      const slug = teamIds.get(squad.IdTeam);
      if (!slug) return [];
      const teamId = `2022-${slug}`;
      return (squad.Players ?? []).map((player) => {
        const stats = statByPlayerId.get(player.IdPlayer);
        const position = positionFromFifa(player.Position);
        return {
          id: `${teamId}-fifa-${player.IdPlayer}`,
          teamId,
          name: formatOfficialName(localized(player.PlayerName)),
          nameCn: getChinesePlayerName(formatOfficialName(localized(player.PlayerName))),
          position,
          goals: statValue(stats, 1),
          assists: statValue(stats, 219),
          appearances: statValue(stats, 638),
          radar: radarByPosition(position, formatOfficialName(localized(player.PlayerName))),
          note: `球员名单和参赛统计来自 FIFA 官方 2022 API；球衣号 ${player.JerseyNum ?? '-'}。`,
        };
      });
    });

    if (players.length < 700) throw new Error(`FIFA 2022 球员记录不足：${players.length}`);
    const stripped = stripTemplateRadar(players);
    const enhanced = await enhanceRadarFromCache(stripped);
    await writeSavedFifaPlayers(enhanced);
    fifaCache = { checkedAt: now, players: enhanced };
    return enhanced;
  })();

  try {
    return await fifaCachePromise;
  } finally {
    fifaCachePromise = null;
  }
}

function fallbackBaidu2022Players(teamId: string): Player[] {
  const slug = teamId.replace('2022-', '');
  const names = rosters[slug] ?? [];
  const localByName = new Map(localPlayers.filter((player) => player.teamId === teamId).map((player) => [normalizeName(player.name), player]));

  return names.map((name, index) => {
    const position = positionByIndex(index);
    const local = localByName.get(normalizeName(name));
    return local ?? {
      id: `${teamId}-player-${index + 1}`,
      teamId,
      name,
      nameCn: name,
      position,
      goals: 0,
      assists: 0,
      appearances: 0,
      note: '球员姓名来自百度百科 2022 世界杯球员名单；FIFA 官方统计暂时获取失败，已使用本地兜底名单。',
    };
  });
}

/** 清除模板生成的雷达值，只保留 API-Football 真实数据和手工编写的球星数据 */
function stripTemplateRadar(players: Player[]): Player[] {
  return players.map((player) => {
    if (player.note?.includes('API-Football')) return player;
    if (localPlayers.some((lp) => lp.teamId === player.teamId && normalizeName(lp.name) === normalizeName(player.name))) return player;
    if (player.radar) {
      const { radar, ...rest } = player;
      return rest as Player;
    }
    return player;
  });
}

/** 尝试用 API-Football 真实数据替换球员雷达值 */
async function enhanceRadarFromCache(players: Player[]): Promise<Player[]> {
  return Promise.all(players.map(async (player) => {
    if (player.radar) return player;
    const realRadar = await getPlayerRadar(player.teamId, player.name);
    if (realRadar) {
      return { ...player, radar: realRadar, note: (player.note ?? '') + '；雷达值来自 API-Football 真实赛事统计。' };
    }
    return player;
  }));
}

export async function getBaidu2022Players(teamId: string): Promise<Player[]> {
  try {
    return (await loadFifa2022Players()).filter((player) => player.teamId === teamId);
  } catch {
    return fallbackBaidu2022Players(teamId);
  }
}

export async function getAllBaidu2022Players(): Promise<Player[]> {
  try {
    return await loadFifa2022Players();
  } catch {
    return Object.keys(rosters).flatMap((slug) => fallbackBaidu2022Players(`2022-${slug}`));
  }
}
