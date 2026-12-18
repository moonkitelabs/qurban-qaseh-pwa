import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { HelmetProvider } from 'react-helmet-async'
import { queryClient } from './app/query'
import { AppRouter } from './app/router'
import { ThemeSync } from './app/theme'
import { Toaster } from './components/ui'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HelmetProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeSync />
        <AppRouter />
        <Toaster />
      </QueryClientProvider>
    </HelmetProvider>
  </StrictMode>,
)
