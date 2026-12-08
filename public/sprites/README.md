# 外部 PNG 像素素材包接入说明

将你下载的俯视角像素素材包（例如 itch.io 的 *Cute Fantasy RPG*）中的 PNG 文件放入本目录 `public/sprites/`，并新建 `manifest.json` 即可自动替换对应贴图，无需改代码：

```json
{
  "player_down": { "src": "Player.png", "sx": 0, "sy": 0, "sw": 32, "sh": 32 },
  "player_up": { "src": "Player.png", "sx": 0, "sy": 64, "sw": 32, "sh": 32 },
  "player_left": { "src": "Player.png", "sx": 0, "sy": 32, "sw": 32, "sh": 32 },
  "player_right": { "src": "Player.png", "sx": 0, "sy": 96, "sw": 32, "sh": 32 }
}
```

支持的键名包括：`player_down` / `player_up` / `player_left` / `player_right`、`companion_down` / `companion_up` / `companion_left` / `companion_right`、`tree`、`flower`、`fence`、`lantern_post`、`flower_box` 等。未配置的键会自动使用内置像素贴图兜底。
