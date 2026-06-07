import { createRouter, createWebHistory } from 'vue-router'

import DashboardView from '../views/DashboardView.vue'
import ProjectsView from '../views/ProjectsView.vue'
import TasksView from '../views/TasksView.vue'
import MaterialsView from '../views/MaterialsView.vue'
import LoginView from '../views/LoginView.vue'
import AnalyticsView from '../views/AnalyticsView.vue'
import ProfileView from '../views/ProfileView.vue'
import AccountingView from '../views/AccountingView.vue'
import DocumentsView from '../views/DocumentsView.vue'
import LogisticsView from '../views/LogisticsView.vue'
import ConstructionView from '../views/ConstructionView.vue'
import EmployeesView    from '../views/EmployeesView.vue'
import Ks2View         from '../views/Ks2View.vue'
import MapView         from '../views/MapView.vue'

const routes = [
    {
        path: '/login',
        component: LoginView
    },
    {
        path: '/',
        component: DashboardView,
        meta: { requiresAuth: true }
    },
    {
        path: '/projects',
        component: ProjectsView,
        meta: { requiresAuth: true }
    },
    {
        path: '/tasks',
        component: TasksView,
        meta: { requiresAuth: true }
    },
    {
        path: '/materials',
        component: MaterialsView,
        meta: { requiresAuth: true }
    },
    {
        path: '/analytics',
        component: AnalyticsView,
        meta: { requiresAuth: true }
    },
    {   path: '/profile', 
        component: ProfileView, 
        meta: { requiresAuth: true }
    },
    {   path: '/accounting', 
        component: AccountingView, 
        meta: { requiresAuth: true } 
    },
    {   path: '/documents', 
        component: DocumentsView, 
        meta: { requiresAuth: true } 
    },
    {   path: '/logistics', 
        component: LogisticsView, 
        meta: { requiresAuth: true } 
    },
    {   path: '/construction',
        component: ConstructionView,
        meta: { requiresAuth: true }
    },
    {   path: '/employees',
        component: EmployeesView,
        meta: { requiresAuth: true }
    },
    {   path: '/acts',
        component: Ks2View,
        meta: { requiresAuth: true }
    },
    {   path: '/map',
        component: MapView,
        meta: { requiresAuth: true }
    },
]

const router = createRouter({
    history: createWebHistory(),
    routes
})

router.beforeEach((to, from, next) => {
    const token = localStorage.getItem('token')

    if (to.meta.requiresAuth && !token) {
        next('/login')
    } else {
        next()
    }
})

export default router