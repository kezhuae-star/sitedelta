<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()

const username = ref('')
const password = ref('')

async function login() {

    const response = await fetch(
        '/api/login',
        {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                username: username.value,
                password: password.value
            })
        }
    )

    const data = await response.json()

    if (data.token) {

        localStorage.setItem('token', data.token)

        const payload = JSON.parse(
            atob(data.token.split('.')[1])
        )

        localStorage.setItem('role', payload.role)

        router.push('/')

    } else {

        alert('Ошибка авторизации')
    }
}
</script>

<template>
  <div class="login-page">

    <div class="login-card">

      <h1>Вход в систему</h1>

      <input
        v-model="username"
        placeholder="Логин"
      />

      <input
        v-model="password"
        type="password"
        placeholder="Пароль"
      />

      <button @click="login">
        Войти
      </button>

    </div>

  </div>
</template>

<style scoped>
.login-page {
    width: 100%;
    height: 100vh;

    display: flex;
    justify-content: center;
    align-items: center;

    background: #e2e8f0;
}

.login-card {
    width: 400px;

    background: white;

    padding: 40px;

    border-radius: 20px;

    box-shadow: 0 4px 30px rgba(0,0,0,0.1);

    display: flex;
    flex-direction: column;

    gap: 20px;
}

input {
    padding: 14px;

    border-radius: 10px;

    border: 1px solid #cbd5e1;
}

button {
    padding: 14px;
    border: none;
    border-radius: 10px;
    background: #0ea5e9;
    color: white;
    cursor: pointer;
    font-size: 16px;
}

/* -------- Мобайл -------- */
@media (max-width: 480px) {
    .login-card {
        width: 92vw;
        padding: 28px 20px;
        border-radius: 16px;
    }

    h1 { font-size: 22px !important; }

    input, button { font-size: 16px; } /* предотвращает авто-zoom на iOS */
}
</style>