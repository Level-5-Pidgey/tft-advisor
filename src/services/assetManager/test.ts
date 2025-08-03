// Simple test file to validate the Asset Manager implementation
// This would be run with: bun run src/services/assetManager/test.ts

import { AssetManager, getAssetManager } from './index';
import { DownloadProgress } from '../../types/tft';

async function testAssetManager() {
  console.log('🚀 Testing TFT Asset Manager...\n');

  // Create progress handler
  const onProgress = (progress: DownloadProgress) => {
    const { stage, percentage, message } = progress;
    console.log(`[${stage.toUpperCase()}] ${percentage}% - ${message}`);
  };

  try {
    // Initialize Asset Manager
    const assetManager = getAssetManager({
      cacheDirectory: './src/assets',
      enableProgressTracking: true
    }, onProgress);

    console.log('📦 Initializing Asset Manager...');
    const initResult = await assetManager.initialize();
    
    if (initResult.success) {
      console.log(`✅ Initialization successful!`);
      console.log(`Version: ${initResult.version}`);
      console.log(`From cache: ${initResult.fromCache}`);
      
      // Get asset statistics
      const stats = await assetManager.getAssetStats();
      console.log('\n📊 Asset Statistics:');
      console.log(`- Version: ${stats.version}`);
      console.log(`- Items: ${stats.itemCount}`);
      console.log(`- Champions: ${stats.championCount}`);
      console.log(`- Traits: ${stats.traitCount}`);
      console.log(`- Augments: ${stats.augmentCount}`);
      console.log(`- Cache size: ${stats.cacheSize}`);
      console.log(`- Last updated: ${stats.lastUpdated}`);
      console.log(`- Cache valid: ${stats.isValid}`);

      // Test getting specific data
      console.log('\n🎯 Testing data access...');
      const items = await assetManager.getItems();
      const champions = await assetManager.getChampions();
      
      if (items && champions) {
        const sampleItem = Object.values(items)[0] as any;
        const sampleChampion = Object.values(champions)[0] as any;
        
        console.log(`Sample item: ${sampleItem?.name} (${sampleItem?.id})`);
        console.log(`Sample champion: ${sampleChampion?.name} (Cost: ${sampleChampion?.cost})`);
        
        // Test image path resolution
        const itemImagePath = await assetManager.getImagePath('items', sampleItem?.id);
        const championImagePath = await assetManager.getImagePath('champions', sampleChampion?.id);
        
        console.log(`Item image: ${itemImagePath ? 'Found' : 'Not found'}`);
        console.log(`Champion image: ${championImagePath ? 'Found' : 'Not found'}`);
      }

      // Check for updates
      console.log('\n🔄 Checking for updates...');
      const updateCheck = await assetManager.checkForUpdates();
      console.log(`Has update: ${updateCheck.hasUpdate}`);
      console.log(`Current version: ${updateCheck.currentVersion}`);
      console.log(`Cached version: ${updateCheck.cachedVersion}`);

    } else {
      console.error('❌ Initialization failed:', initResult.error);
    }

  } catch (error) {
    console.error('💥 Test failed:', error);
  }
}

// Export test functions for external use
export { testAssetManager };

// Run test if this file is executed directly
if (import.meta.main) {
  testAssetManager().then(() => {
    console.log('\n✨ Test completed!');
    process.exit(0);
  }).catch((error) => {
    console.error('\n💥 Test failed with error:', error);
    process.exit(1);
  });
}