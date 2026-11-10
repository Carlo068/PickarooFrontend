import { useState } from 'react'
import type { FormEvent } from 'react'

export function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    console.log({ email, password })
  }

  return (
    <form className="flex w-full max-w-sm flex-col gap-4" onSubmit={handleSubmit}>
      <h1 className="text-2xl font-semibold">Iniciar sesión</h1>

      <label className="flex flex-col gap-1">
        <span>Correo electrónico</span>
        <input
          className="rounded border border-gray-300 px-3 py-2"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
      </label>

      <label className="flex flex-col gap-1">
        <span>Contraseña</span>
        <input
          className="rounded border border-gray-300 px-3 py-2"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
      </label>

      <button className="rounded bg-black px-4 py-2 text-white" type="submit">
        Entrar
      </button>
    </form>
  )
}

export default Login
