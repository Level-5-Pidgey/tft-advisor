import { Hono } from 'hono'
import { serve } from '@hono/node-server'
import { cors } from 'hono/cors'
import { AssetManager } from '../src/services/assetManager/index.js'
import type { TFTData } from '../src/types/tft.js'
import { FileUtils } from '../src/utils/fileUtils.js'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const app = new Hono()

// Enable CORS for frontend
app.use('*', cors({
  origin: 'http://localhost:5173', // Vite dev server
  credentials: true,
}))

// Initialize asset manager
const assetManager = new AssetManager({
  cacheDirectory: FileUtils.joinPath(__dirname, '..', 'src', 'assets', 'extracted'),
  enableProgressTracking: true
})

// Asset status endpoint
app.get('/api/assets/status', async (c) => {
  try {
    const stats = await assetManager.getAssetStats()
    const isInitialized = assetManager.isInitialized()
    
    return c.json({
      initialized: isInitialized,
      version: stats.version,
      lastUpdated: stats.lastUpdated,
      itemCount: stats.itemCount,
      championCount: stats.championCount,
      traitCount: stats.traitCount,
      augmentCount: stats.augmentCount,
      cacheSize: stats.cacheSize,
      isValid: stats.isValid
    })
  } catch (error) {
    return c.json({ 
      error: error instanceof Error ? error.message : 'Unknown error',
      initialized: false 
    }, 500)
  }
})

// Update assets endpoint with progress streaming
app.post('/api/assets/update', async (c) => {
  try {
    const result = await assetManager.updateAssets(true)
    
    if (result.success) {
      return c.json({
        success: true,
        version: result.version,
        fromCache: result.fromCache
      })
    } else {
      return c.json({
        success: false,
        error: result.error?.message || 'Update failed'
      }, 500)
    }
  } catch (error) {
    return c.json({ 
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    }, 500)
  }
})

// SSE endpoint for streaming update progress
app.get('/api/assets/update/stream', async (c) => {
  const encoder = new TextEncoder()
  
  // Create a readable stream for SSE
  const stream = new ReadableStream({
    start(controller) {
      const sendEvent = (data: any) => {
        const message = `data: ${JSON.stringify(data)}\n\n`
        controller.enqueue(encoder.encode(message))
      }

      // Send initial connection event
      sendEvent({ type: 'connected', message: 'Connected to update stream' })

      // Start the update process with progress callback
      assetManager.updateAssets(true, (progress) => {
        sendEvent({ type: 'progress', data: progress })
      }).then((result) => {
        if (result.success) {
          sendEvent({ 
            type: 'complete', 
            data: { 
              success: true, 
              version: result.version, 
              fromCache: result.fromCache 
            } 
          })
        } else {
          sendEvent({ 
            type: 'error', 
            data: { 
              success: false, 
              error: result.error?.message || 'Update failed' 
            } 
          })
        }
        controller.close()
      }).catch((error) => {
        sendEvent({ 
          type: 'error', 
          data: { 
            success: false, 
            error: error instanceof Error ? error.message : 'Unknown error' 
          } 
        })
        controller.close()
      })
    },
    cancel() {
      console.log('SSE stream cancelled by client')
    }
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': 'http://localhost:5173',
      'Access-Control-Allow-Credentials': 'true'
    }
  })
})

// Get all TFT data
app.get('/api/assets/data', async (c) => {
  try {
    // Initialize if not already done
    if (!assetManager.isInitialized()) {
      await assetManager.initialize()
    }
    
    const data = await assetManager.getAssets()
    
    if (!data) {
      return c.json({ error: 'No asset data available' }, 404)
    }
    
    return c.json(data)
  } catch (error) {
    return c.json({ 
      error: error instanceof Error ? error.message : 'Unknown error'
    }, 500)
  }
})

// Serve image files
app.get('/api/assets/images/:type/:id', async (c) => {
  try {
    const { type, id } = c.req.param()
    
    if (!['items', 'champions', 'traits', 'augments'].includes(type)) {
      return c.json({ error: 'Invalid image type' }, 400)
    }
    
    const imagePath = await assetManager.getImagePath(type as any, id)
    
    if (!imagePath) {
      return c.json({ error: 'Image not found' }, 404)
    }
    
    // For now, just return the path
    // In a full implementation, you'd serve the actual file
    return c.json({ imagePath })
  } catch (error) {
    return c.json({ 
      error: error instanceof Error ? error.message : 'Unknown error'
    }, 500)
  }
})

// Health check endpoint
app.get('/health', (c) => {
  return c.json({ status: 'OK', timestamp: new Date().toISOString() })
})

const port = process.env.PORT || 3001

console.log(`🚀 TFT Advisor Backend starting on port ${port}`)

serve({
  fetch: app.fetch,
  port: Number(port),
})

console.log(`✅ Server running at http://localhost:${port}`)