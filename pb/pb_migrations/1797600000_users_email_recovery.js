/// <reference path="../pb_data/types.d.ts" />

// 账号邮箱 / 找回密码支持：
// 1. 呼号唯一索引：登录钩子按呼号查找账号，必须确保呼号唯一；
// 2. 用户不能通过普通记录更新直接改 email：邮箱变更必须走 PB 的
//    request-email-change → confirm-email-change 邮件确认流程；
// 3. 重置密码 / 确认邮箱的邮件链接指向本站前端页面，而不是 PB 后台。
//
// 注意：邮件里的 {APP_URL} 来自 PocketBase 后台 Settings → Application URL，
// 生产环境应设为 https://wwa.bh4gaa.top，否则链接会指向 localhost。

const RESET_TEMPLATE = {
  subject: '重置 {APP_NAME} 密码',
  body:
    '<p>你好，</p>' +
    '<p>你申请重置 WWA 通联日志账号密码。请点击下面的链接设置新密码（30 分钟内有效）：</p>' +
    '<p><a class="btn" href="{APP_URL}/reset-password?token={TOKEN}" target="_blank" rel="noopener">重置密码</a></p>' +
    '<p><i>如果这不是你本人操作，请忽略这封邮件。</i></p>' +
    '<p>谢谢，<br/>{APP_NAME}</p>',
}

const EMAIL_CHANGE_TEMPLATE = {
  subject: '确认 {APP_NAME} 新邮箱',
  body:
    '<p>你好，</p>' +
    '<p>你申请把 WWA 通联日志账号邮箱改为新地址。请点击下面的链接，并输入账号密码完成确认（30 分钟内有效）：</p>' +
    '<p><a class="btn" href="{APP_URL}/confirm-email?token={TOKEN}" target="_blank" rel="noopener">确认新邮箱</a></p>' +
    '<p><i>如果这不是你本人操作，请忽略这封邮件。</i></p>' +
    '<p>谢谢，<br/>{APP_NAME}</p>',
}

const DEFAULT_RESET_TEMPLATE = {
  subject: 'Reset your {APP_NAME} password',
  body: '<p>Hello,</p>\n<p>Click on the button below to reset your password.</p>\n<p>\n  <a class="btn" href="{APP_URL}/_/#/auth/confirm-password-reset/{TOKEN}" target="_blank" rel="noopener">Reset password</a>\n</p>\n<p><i>If you didn\'t ask to reset your password, please ignore this email.</i></p>\n<p>\n  Thanks,<br/>\n  {APP_NAME} team\n</p>',
}

const DEFAULT_EMAIL_CHANGE_TEMPLATE = {
  subject: 'Confirm your {APP_NAME} new email address',
  body: '<p>Hello,</p>\n<p>Click on the button below to confirm your new email address.</p>\n<p>\n  <a class="btn" href="{APP_URL}/_/#/auth/confirm-email-change/{TOKEN}" target="_blank" rel="noopener">Confirm new email</a>\n</p>\n<p><i>If you didn\'t ask to change your email address, please ignore this email.</i></p>\n<p>\n  Thanks,<br/>\n  {APP_NAME} team\n</p>',
}

const CALLSIGN_INDEX = "CREATE UNIQUE INDEX `idx_callsign__pb_users_auth_` ON `users` (`callsign`) WHERE `callsign` != ''"

const OLD_UPDATE_RULE =
  '@request.auth.role = "admin" || ' +
  '(id = @request.auth.id && ' +
  '@request.body.role:isset = false && ' +
  '@request.body.helper_active:isset = false && ' +
  '@request.body.callsign:isset = false)'

const NEW_UPDATE_RULE =
  '@request.auth.role = "admin" || ' +
  '(id = @request.auth.id && ' +
  '@request.body.role:isset = false && ' +
  '@request.body.helper_active:isset = false && ' +
  '@request.body.callsign:isset = false && ' +
  '@request.body.email:isset = false)'

migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId('_pb_users_auth_')

    const indexes = Array.isArray(collection.indexes) ? collection.indexes.slice() : []
    if (!indexes.some((sql) => sql.indexOf('idx_callsign__pb_users_auth_') >= 0)) {
      indexes.push(CALLSIGN_INDEX)
    }
    collection.indexes = indexes

    collection.updateRule = NEW_UPDATE_RULE

    // PocketBase 的 JS Collection 会把 auth 专属 options 展开成顶层属性，
    // 直接改这些属性即可；改 collection.options 不会回写。
    collection.resetPasswordTemplate = RESET_TEMPLATE
    collection.confirmEmailChangeTemplate = EMAIL_CHANGE_TEMPLATE

    return app.save(collection)
  },
  (app) => {
    const collection = app.findCollectionByNameOrId('_pb_users_auth_')

    collection.indexes = (collection.indexes || []).filter(
      (sql) => sql.indexOf('idx_callsign__pb_users_auth_') < 0
    )
    collection.updateRule = OLD_UPDATE_RULE

    collection.resetPasswordTemplate = DEFAULT_RESET_TEMPLATE
    collection.confirmEmailChangeTemplate = DEFAULT_EMAIL_CHANGE_TEMPLATE

    return app.save(collection)
  }
)
