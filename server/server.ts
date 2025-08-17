import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { cors } from 'hono/cors';
import { AssetManager } from '../src/services/assetManager';
import { CompositionService } from './services/CompositionService';
import { RecommendationEngine } from './services/RecommendationEngine';

const app = new Hono();

app.use(
	'*',
	cors({
		origin: 'http://localhost:5173',
		credentials: true,
	})
);

const assetManager = new AssetManager();
const compositionService = new CompositionService(assetManager);
let recommendationEngine: RecommendationEngine | null = null;
const getRecommendationEngine = async (): Promise<RecommendationEngine> => {
	if (!recommendationEngine) {
		try {
			if (!assetManager.isInitialized()) {
				await assetManager.initialize();
			}

			const assetData = await assetManager.getAssets();
			recommendationEngine = new RecommendationEngine(compositionService, assetData);
		} catch (error) {
			console.warn(
				'[Server] Failed to initialize recommendation engine with asset data, falling back to basic engine:',
				error
			);
			recommendationEngine = new RecommendationEngine(compositionService);
		}
	}
	return recommendationEngine;
};

let isUpdating = false;
app.get('/api/assets/status', async c => {
	try {
		const stats = await assetManager.getAssetStats();
		const isInitialized = assetManager.isInitialized();

		return c.json({
			initialized: isInitialized,
			isUpdating,
			version: stats.version,
			lastUpdated: stats.lastUpdated,
			itemCount: stats.itemCount,
			championCount: stats.championCount,
			traitCount: stats.traitCount,
			augmentCount: stats.augmentCount,
			cacheSize: stats.cacheSize,
			isValid: stats.isValid,
		});
	} catch (error) {
		return c.json(
			{
				error: error instanceof Error ? error.message : 'Unknown error',
				initialized: false,
			},
			500
		);
	}
});

// Update assets endpoint with progress streaming
app.post('/api/assets/update', async c => {
	// Check if an update is already in progress
	if (isUpdating) {
		return c.json(
			{
				success: false,
				error: 'Update already in progress',
				inProgress: true,
			},
			202 // Accepted but processing
		);
	}

	try {
		isUpdating = true;
		const result = await assetManager.updateAssets(true);

		if (result.success) {
			// Reset recommendation engine to reinitialize with new assets
			recommendationEngine = null;

			return c.json({
				success: true,
				version: result.version,
				fromCache: result.fromCache,
			});
		} else {
			return c.json(
				{
					success: false,
					error: result.error?.message || 'Update failed',
				},
				500
			);
		}
	} catch (error) {
		return c.json(
			{
				success: false,
				error: error instanceof Error ? error.message : 'Unknown error',
			},
			500
		);
	} finally {
		isUpdating = false;
	}
});

// SSE endpoint for streaming update progress
app.get('/api/assets/update/stream', async () => {
	const encoder = new TextEncoder();

	// Create a readable stream for SSE
	const stream = new ReadableStream({
		start(controller) {
			const sendEvent = (data: unknown) => {
				const message = `data: ${JSON.stringify(data)}\n\n`;
				controller.enqueue(encoder.encode(message));
			};

			// Send initial connection event
			sendEvent({ type: 'connected', message: 'Connected to update stream' });

			// Check if an update is already in progress
			if (isUpdating) {
				sendEvent({
					type: 'error',
					data: {
						success: false,
						error: 'Update already in progress',
					},
				});
				controller.close();
				return;
			}

			// Start the update process with progress callback
			isUpdating = true;
			assetManager
				.updateAssets(true, progress => {
					sendEvent({ type: 'progress', data: progress });
				})
				.then(result => {
					if (result.success) {
						sendEvent({
							type: 'complete',
							data: {
								success: true,
								version: result.version,
								fromCache: result.fromCache,
							},
						});
					} else {
						sendEvent({
							type: 'error',
							data: {
								success: false,
								error: result.error?.message || 'Update failed',
							},
						});
					}
					controller.close();
				})
				.catch(error => {
					sendEvent({
						type: 'error',
						data: {
							success: false,
							error: error instanceof Error ? error.message : 'Unknown error',
						},
					});
					controller.close();
				})
				.finally(() => {
					isUpdating = false;
				});
		},
		cancel() {
			// SSE stream cancelled by client
			isUpdating = false;
		},
	});

	return new Response(stream, {
		headers: {
			'Content-Type': 'text/event-stream',
			'Cache-Control': 'no-cache',
			Connection: 'keep-alive',
			'Access-Control-Allow-Origin': 'http://localhost:5173',
			'Access-Control-Allow-Credentials': 'true',
		},
	});
});

// Get all TFT data
app.get('/api/assets/data', async c => {
	try {
		// Initialize if not already done
		if (!assetManager.isInitialized()) {
			await assetManager.initialize();
		}

		const data = await assetManager.getAssets();

		if (!data) {
			return c.json({ error: 'No asset data available' }, 404);
		}

		return c.json(data);
	} catch (error) {
		return c.json(
			{
				error: error instanceof Error ? error.message : 'Unknown error',
			},
			500
		);
	}
});

// Calculate component priority for a composition
app.post('/api/compositions/component-priority', async c => {
	try {
		const body = await c.req.json();
		const { units, playerItems } = body;

		if (!units || (!units.early && !units.late)) {
			return c.json({ error: 'Invalid composition data' }, 400);
		}

		// Initialize if not already done
		if (!assetManager.isInitialized()) {
			await assetManager.initialize();
		}

		// Get all items from asset manager
		const items = await assetManager.getItems();

		if (!items) {
			return c.json({ error: 'No asset data available' }, 404);
		}

		// Count player items (convert array to counts)
		const playerItemCounts: Record<string, number> = {};
		if (playerItems && Array.isArray(playerItems)) {
			for (const itemId of playerItems) {
				playerItemCounts[itemId] = (playerItemCounts[itemId] || 0) + 1;
			}
		}

		// Extract all items needed from the composition
		const itemsNeeded: string[] = [];
		const allUnits = [...(units.early || []), ...(units.late || [])];

		for (const unit of allUnits) {
			if (unit.items && Array.isArray(unit.items)) {
				itemsNeeded.push(...unit.items);
			}
		}

		// Count components needed for all items
		const componentNeeds: Record<string, number> = {};
		const itemsProcessed: string[] = [];

		for (const itemId of itemsNeeded) {
			const item = items[itemId];
			if (!item) {
				console.warn(`Item ${itemId} not found in asset data`);
				continue;
			}

			itemsProcessed.push(itemId);

			// If item has composition, count its components
			if (item.composition && item.composition.length > 0) {
				for (const componentId of item.composition) {
					componentNeeds[componentId] = (componentNeeds[componentId] || 0) + 1;
				}
			} else {
				// If no composition data, treat the item itself as needed
				// (this handles basic components or items without crafting recipes)
				componentNeeds[itemId] = (componentNeeds[itemId] || 0) + 1;
			}
		}

		// Subtract what the player already has
		const componentPriority: Array<{ componentId: string; needed: number; owned: number; priority: number }> = [];

		for (const [componentId, needed] of Object.entries(componentNeeds)) {
			const owned = playerItemCounts[componentId] || 0;
			const priority = Math.max(0, needed - owned); // How many more we need

			if (priority > 0) {
				componentPriority.push({
					componentId,
					needed,
					owned,
					priority,
				});
			}
		}

		// Sort by priority (highest first), then by total needed
		componentPriority.sort((a, b) => {
			if (a.priority !== b.priority) {
				return b.priority - a.priority; // Descending by priority
			}
			return b.needed - a.needed; // Descending by total needed
		});

		return c.json({
			componentPriority: componentPriority.map(item => item.componentId),
			success: true,
			calculation: {
				itemsNeeded: itemsProcessed,
				componentsNeeded: Object.keys(componentNeeds),
				playerItems: playerItems || [],
				componentDetails: componentPriority,
				totalItemsInComposition: itemsNeeded.length,
				uniqueItemsProcessed: itemsProcessed.length,
			},
		});
	} catch (error) {
		return c.json(
			{
				error: error instanceof Error ? error.message : 'Unknown error',
			},
			500
		);
	}
});

// Get crafting components for an item
app.get('/api/items/:itemId/components', async c => {
	try {
		const { itemId } = c.req.param();

		// Initialize if not already done
		if (!assetManager.isInitialized()) {
			await assetManager.initialize();
		}

		// Get all items from asset manager
		const items = await assetManager.getItems();

		if (!items) {
			return c.json({ error: 'No asset data available' }, 404);
		}

		// Find the requested item
		const item = items[itemId];

		if (!item) {
			return c.json(
				{
					error: `Item with ID '${itemId}' not found`,
					itemId,
					success: false,
				},
				404
			);
		}

		// Return the item's composition (crafting components)
		return c.json({
			itemId,
			itemName: item.name,
			components: item.composition || [], // Empty array if no composition data
			success: true,
		});
	} catch (error) {
		return c.json(
			{
				error: error instanceof Error ? error.message : 'Unknown error',
			},
			500
		);
	}
});

// Serve image files
app.get('/api/assets/images/:type/:id', async c => {
	try {
		const { type, id } = c.req.param();

		if (!['items', 'champions', 'traits', 'augments'].includes(type)) {
			return c.json({ error: 'Invalid image type' }, 400);
		}

		const imagePath = await assetManager.getImagePath(type as 'items' | 'champions' | 'traits' | 'augments', id);

		if (!imagePath) {
			return c.json({ error: 'Image not found' }, 404);
		}

		// For now, just return the path
		// In a full implementation, you'd serve the actual file
		return c.json({ imagePath });
	} catch (error) {
		return c.json(
			{
				error: error instanceof Error ? error.message : 'Unknown error',
			},
			500
		);
	}
});

// Get personalized recommendations based on board state
app.post('/api/recommendations', async c => {
	try {
		const body = await c.req.json();
		const { boardState, maxResults = 5, minScore = 0 } = body;

		if (!boardState) {
			return c.json({ error: 'Board state is required' }, 400);
		}

		// Validate board state structure
		if (
			typeof boardState !== 'object' ||
			!boardState.items ||
			!boardState.champions ||
			!Array.isArray(boardState.augments)
		) {
			return c.json({ error: 'Invalid board state format' }, 400);
		}

		// Check if composition service is ready
		if (!compositionService.isReady()) {
			return c.json({ error: 'Composition service not ready' }, 503);
		}

		// Get recommendations using lazy-initialized engine
		const engine = await getRecommendationEngine();
		const recommendations = await engine.getRecommendations(boardState, maxResults, minScore);

		return c.json({
			success: true,
			recommendations,
			metadata: {
				maxResults,
				minScore,
				totalFound: recommendations.length,
				timestamp: new Date().toISOString(),
			},
		});
	} catch (error) {
		console.error('[API] Error getting recommendations:', error);
		return c.json(
			{
				success: false,
				error: error instanceof Error ? error.message : 'Unknown error',
			},
			500
		);
	}
});

// Get composition statistics
app.get('/api/compositions/stats', async c => {
	try {
		const stats = compositionService.getCompositionStats();
		return c.json({
			success: true,
			stats,
		});
	} catch (error) {
		return c.json(
			{
				success: false,
				error: error instanceof Error ? error.message : 'Unknown error',
			},
			500
		);
	}
});

// Manually refresh composition data
app.post('/api/compositions/refresh', async c => {
	try {
		if (compositionService.isUpdating()) {
			return c.json(
				{
					success: false,
					error: 'Composition refresh already in progress',
					inProgress: true,
				},
				202
			);
		}

		const result = await compositionService.refreshCompositions();

		return c.json({
			success: result.success,
			result: {
				totalCompositions: result.totalCompositions,
				sources: result.sources,
				errors: result.errors,
				lastUpdated: result.lastUpdated,
			},
		});
	} catch (error) {
		return c.json(
			{
				success: false,
				error: error instanceof Error ? error.message : 'Unknown error',
			},
			500
		);
	}
});

// Health check endpoint for compositions
app.get('/api/compositions/health', async c => {
	try {
		const isReady = compositionService.isReady();
		const isUpdating = compositionService.isUpdating();
		const stats = compositionService.getCompositionStats();
		const lastResult = compositionService.getLastScrapeResult();

		return c.json({
			ready: isReady,
			updating: isUpdating,
			compositionsCount: stats.totalCompositions,
			lastUpdated: stats.lastUpdated,
			sources: lastResult?.sources || [],
			errors: lastResult?.errors || [],
		});
	} catch (error) {
		return c.json(
			{
				ready: false,
				error: error instanceof Error ? error.message : 'Unknown error',
			},
			500
		);
	}
});

const port = process.env.PORT || 3001;

// Start server and initialize systems
async function startServer() {
	// Start HTTP server first
	serve({
		fetch: app.fetch,
		port: Number(port),
	});

	// Initialize systems in background
	try {
		// Initialize assets first (required for compositions)
		if (!assetManager.isInitialized()) {
			isUpdating = true;
			await assetManager.initialize();
		}

		// Initialize composition service (includes scraping)
		console.log('🔄 Initializing composition service...');
		await compositionService.initialize();
		console.log('✅ Composition service initialized');
	} catch (error) {
		console.error('❌ Failed to initialize systems:', error);
	} finally {
		isUpdating = false;
	}
}

startServer().catch(console.error);
