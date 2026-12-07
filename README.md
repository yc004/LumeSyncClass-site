# LumeSync 课堂 · 文档站

本仓库只承载 [LumeSync 课堂](https://github.com/yc004/LumeSyncClass) 的产品与规范站点，通过 GitHub Pages 发布。

- 站点地址：<https://yc004.github.io/LumeSyncClass-site/>
- 内容来源：主仓库（私有）的 `website/` 目录，经 `git subtree push` 同步至此
- 页面：产品总览、课件能力、设计规范与 API、Studio Agent 教程

**请勿直接在本仓库编辑内容**——下一次同步会覆盖。修改请提交到主仓库的 `website/`，然后执行：

```bash
git subtree push --prefix website site main
```

同步脚本见主仓库 `scripts/publish-site.sh`。
