import { expect, test } from '@playwright/test'

const roles = [
  { role: 'ADMIN', label: 'Administrador', destination: '/app' },
  { role: 'MANAGER', label: 'Gerente', destination: '/app' },
  { role: 'STAFF', label: 'Personal', destination: '/app' },
  { role: 'DELIVERY', label: 'Repartidor', destination: '/app' },
  { role: 'CUSTOMER', label: 'Cliente', destination: '/' },
] as const

for (const { role, label, destination } of roles) {
  test(`inicio de sesión del seed para el rol ${role}`, async ({ page }) => {
    const email = process.env[`E2E_${role}_EMAIL`]
    const password = process.env[`E2E_${role}_PASSWORD`]
    expect(email, `falta la cuenta E2E ${role}`).toBeTruthy()
    expect(password, `falta la contraseña E2E ${role}`).toBeTruthy()

    await page.goto('/login')
    await page.getByLabel('Correo electrónico').fill(email!)
    await page.getByLabel('Contraseña').fill(password!)
    await page.getByRole('button', { name: 'Entrar' }).click()
    await expect(page).toHaveURL(new RegExp(`${destination.replaceAll('/', '\\/')}\\/?$`))

    if (role === 'CUSTOMER') {
      await expect(page.getByRole('link', { name: 'Crear cuenta' })).toHaveCount(0)
    } else {
      await expect(page.getByText(label, { exact: true })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Cerrar sesión' })).toBeVisible()
    }
  })
}

test('language follows browser, switches, and persists after reload', async ({ browser }) => {
  const page = await browser.newPage({ locale: 'en-US' })
  await page.goto('/login')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByLabel('Email address')).toBeVisible()

  await page.getByRole('button', { name: 'ES' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'es')
  await expect(page.getByLabel('Correo electrónico')).toBeVisible()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'es')

  await page.getByRole('button', { name: 'EN', exact: true }).click()
  await expect(page.getByLabel('Email address')).toBeVisible()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await page.close()
})

test('personal confirma pedido, actualiza existencias y administración ve el evento de auditoría', async ({ browser, request }) => {
  const orderId = process.env.E2E_ORDER_ID!
  const orderNumber = process.env.E2E_ORDER_NUMBER!
  const productName = process.env.E2E_PRODUCT_NAME!
  const initialStock = Number(process.env.E2E_PRODUCT_INITIAL_STOCK)
  const targetStock = initialStock + 3

  const staff = await browser.newPage({ locale: 'es-MX' })
  await staff.goto('/login')
  await staff.getByLabel('Correo electrónico').fill(process.env.E2E_STAFF_EMAIL!)
  await staff.getByLabel('Contraseña').fill(process.env.E2E_STAFF_PASSWORD!)
  await staff.getByRole('button', { name: 'Entrar' }).click()
  await expect(staff).toHaveURL(/\/app\/?$/)

  await staff.goto(`/app/sucursal/pedidos/${orderId}`)
  await expect(staff.getByRole('heading', { name: `Pedido ${orderNumber}` })).toBeVisible()
  await staff.getByRole('button', { name: 'Confirmar pedido' }).click()
  await expect(staff.getByText('Confirmado', { exact: true })).toBeVisible()

  await staff.goto('/app/sucursal/inventario')
  const stock = staff.getByRole('spinbutton', { name: `Stock de ${productName}` })
  await expect(stock).toBeVisible()
  await stock.fill(String(targetStock))
  await staff.getByRole('button', { name: `Guardar stock de ${productName}` }).click()
  await expect(staff.getByText('Guardado', { exact: true })).toBeVisible()
  await staff.close()

  const adminToken = process.env.E2E_ADMIN_TOKEN!
  const gateway = process.env.E2E_TEST_GATEWAY_URL!
  const day = new Date().toISOString().slice(0, 10)
  const reason = `Stock ${initialStock} → ${targetStock}`
  let lastAuditResponse = 'No se recibió respuesta de auditoría'
  await expect.poll(async () => {
    const response = await request.post(gateway, {
      headers: { authorization: `Bearer ${adminToken}` },
      data: {
        query: 'query($category:AuditCategory!,$day:String,$type:String){auditEvents(category:$category,day:$day,type:$type,limit:500){id type targetId reason}}',
        variables: { category: 'CATALOG', day, type: 'STOCK_SET' },
      },
    })
    if (!response.ok()) return false
    const body = await response.json()
    lastAuditResponse = JSON.stringify(body.errors ?? body.data?.auditEvents?.slice(0, 3) ?? body)
    return body.data?.auditEvents?.some((event: { type: string; targetId: string; reason?: string }) => event.type === 'STOCK_SET' && event.targetId === process.env.E2E_PRODUCT_ID && event.reason === reason) ?? false
  }, { timeout: 20_000, intervals: [500, 1000, 2000] }).toBe(true).catch(error => {
    console.error(`Auditoría esperada: ${reason}. Consulta GraphQL: ${lastAuditResponse}`)
    throw error
  })

  const admin = await browser.newPage({ locale: 'es-MX' })
  await admin.goto('/login')
  await admin.getByLabel('Correo electrónico').fill(process.env.E2E_ADMIN_EMAIL!)
  await admin.getByLabel('Contraseña').fill(process.env.E2E_ADMIN_PASSWORD!)
  await admin.getByRole('button', { name: 'Entrar' }).click()
  await expect(admin).toHaveURL(/\/app\/?$/)
  await admin.goto('/app/admin/auditoria')
  await admin.getByLabel('Categoría').selectOption('CATALOG')
  await admin.getByRole('button', { name: `Historial de product · ${process.env.E2E_PRODUCT_ID}` }).first().click()
  await expect(admin.getByText(reason, { exact: true }).first()).toBeVisible()
})
