# Merry Christmas Ms. Li

双击 `index.html` 即可用支持 WebGL 2 的浏览器离线打开。分享时只需发送这一个文件。

- 左右拖动旋转圣诞树，上下拖动调整俯仰。滚轮或双指捏合可缩放。
- 双击或双点画面复位。放大看细节时祝福文字会暂时淡出。
- 点击下方的祝福文字可重播逐字动画。开启系统的“减少动态效果”后，祝福直接完整显示。
- 键盘方向键调整视角，`+`、`-` 缩放，空格切换自动旋转，`Home` 或 `0` 复位。

## 修改与构建

在项目根目录运行 `npm ci` 安装依赖，修改源码后运行 `npm run build` 重新生成 `index.html`。构建会把 Three.js、着色器及手写 SVG 字形全部嵌入页面。

- `src/main.js` 控制场景构图、相机、逐字显示间隔。
- `src/lettering.svg` 包含字形和两行文字的排版。
- `src/fir.js`、`src/garland.js` 和 `src/night.js` 分别生成树枝、光带及星顶与周围环境。
- `src/lights.js` 和 `src/optics.js` 绘制粒子、闪光和多层辉光。
- `src/controls.js` 处理鼠标、触屏和键盘输入。
