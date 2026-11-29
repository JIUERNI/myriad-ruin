繁生千相 · Web 版音频投放说明
========================================

这个目录里的音频文件，会被直接复制到 dist/audio/，游戏用相对路径 ./audio/… 读取。
没有文件时游戏**静默运行**，不报错、不阻塞。

一、文件怎么命名
----------------------------------------
文件名 = 编号 + 可选短名 + 扩展名，扩展名支持 .mp3 / .ogg / .wav：

    M1_menu.mp3
    M2_city.mp3
    S05_month_end.mp3

编号必须和下面一致，短名随便写（代码先找 .mp3，再 .ogg，再 .wav）。

二、当前代码已经接的编号
----------------------------------------
音乐（循环）：
    M1_menu            主菜单 / 家世选择
    M2_city            地图、地点、势力、月事件、月报
    M7_stuffing_wait   暗牌植入页（塞牌时的等待感）

音效：
    S05_month_end      月结算

换页自动切曲，见 src/platform/audio.ts 里的 PAGE_BGM 表。
想加更多触发点，就往那张表里加，或调 playSfx('S0x_…')。

三、音量与静音
----------------------------------------
存在 localStorage 的 myriad_ruin.settings.v1 里（键 audio），
默认 BGM 0.5 / 音效 0.7。接口：setBgmVolume / setSfxVolume / setMuted。

四、没接但已留编号的（有文件就能用）
----------------------------------------
M3_yiti / M4_jiulv / M5_sanctum / M6_nantianmen / M8_collapse
S01–S24（S03_confirm、S05_month_end 已在用）

需要哪个触发点在哪儿响，说一句，我接到代码里。
