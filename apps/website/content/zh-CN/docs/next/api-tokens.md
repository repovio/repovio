---
title: 'API 令牌'
description: '允许其他程序通过 REST API 读取选定的数据。'
---

借助 API 令牌，其他程序可以使用您的账户通过 REST API 读取选定的数据。令牌的权限永远不会超过您的权限。MCP 客户端需要改用 [MCP 令牌](/docs/next/mcp)。

<a id="create-a-token"></a>

## 创建令牌

1. 打开 **设置** > **API 令牌**，然后选择 **创建令牌**。
2. 输入名称，并且只选择程序需要的权限。
3. 如有可能，请将令牌限制在个别仓库，并设置到期时间。
4. 将令牌复制到程序的密钥存储中。Repovio 只显示一次，并且只保存其哈希值。

<a id="permissions"></a>

## 权限

| 权限                   | 路径                                                         |
| ---------------------- | ------------------------------------------------------------ |
| **读取仓库**           | `GET /api/v1/repositories`                                   |
| **读取议题和拉取请求** | `GET /api/v1/issues`, `GET /api/v1/pull-requests`            |
| **读取工作流运行**     | `GET /api/v1/workflow-runs`                                  |
| **读取软件包更新**     | `GET /api/v1/package-updates`, `GET /api/v1/update-requests` |
| **读取安全警报**       | `GET /api/v1/security-alerts`                                |

Repovio 会在每次请求时检查您当前的权限。如果您失去对某个仓库的访问权限，您的令牌也会失去。只有经理和管理员可以授予安全警报的访问权限，并且仅限于他们管理的仓库。

适用于所有仓库的令牌也包括您以后可以访问的仓库。适用于选定仓库的令牌永远不会超出该选择范围。

<a id="use-a-token"></a>

## 使用令牌

在授权标头中发送令牌：

```bash
curl --header "Authorization: Bearer $REPOVIO_TOKEN" https://repovio.example.com/api/v1/issues
```

如果令牌无效或路径不接受令牌，Repovio 返回 `401`；如果缺少权限，则返回 `403`；如果记录不在令牌的仓库范围内，则返回 `404`。针对令牌无法读取的数据进行筛选时，返回 `400`。

切勿将令牌写入 URL、受版本控制的文件或日志。

<a id="revoke-a-token"></a>

## 撤销令牌

选择令牌旁边的 **撤销**。令牌会立即失效。管理员还可以查看和撤销其他用户的令牌。
