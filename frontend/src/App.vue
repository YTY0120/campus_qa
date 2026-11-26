<script setup lang="ts">
import {onMounted,ref} from 'vue'
import {currentUser,restoreAuth} from './auth'
import LoginPage from './components/LoginPage.vue'
import ServiceWorkspace from './ServiceWorkspace.vue'
const checking=ref(true)
onMounted(async()=>{try{await restoreAuth()}finally{checking.value=false}})
</script>
<template><div v-if="checking" class="auth-loading" role="status">正在确认登录状态…</div><ServiceWorkspace v-else-if="currentUser" :key="currentUser.id"/><LoginPage v-else/></template>
