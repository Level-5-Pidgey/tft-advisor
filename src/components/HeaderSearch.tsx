import { useState, useRef, useEffect, useCallback } from 'react';
import { type TFTData } from '../types/tft';
import { useUnifiedSearch, type SearchResult } from '../hooks/useUnifiedSearch';
import { useBoardState } from '../stores/boardState';

interface HeaderSearchProps {
  data: TFTData;
}

export function HeaderSearch({
  data
}: HeaderSearchProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  
  const searchInputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  
  const { addItem, cycleChampionStars, setAugment, addAugmentSlot } = useBoardState();
  const { results, isSearching, hasResults } = useUnifiedSearch({
    data,
    searchTerm,
    maxResults: 10
  });

  // Open dropdown when there are results and search term exists
  useEffect(() => {
    setIsDropdownOpen(searchTerm.trim() !== '' && (hasResults || isSearching));
    setSelectedIndex(-1);
  }, [searchTerm, hasResults, isSearching]);

  // Global keyboard shortcut handler
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      // CTRL+K to focus search
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    };

    document.addEventListener('keydown', handleGlobalKeyDown);
    return () => document.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  // Handle keyboard navigation
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (!isDropdownOpen) return;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setSelectedIndex(prev => Math.min(prev + 1, results.length - 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedIndex(prev => Math.max(prev - 1, -1));
        break;
      case 'Enter':
        e.preventDefault();
        if (selectedIndex >= 0 && selectedIndex < results.length) {
          handleSelectResult(results[selectedIndex]);
        }
        break;
      case 'Escape':
        e.preventDefault();
        setIsDropdownOpen(false);
        setSearchTerm('');
        searchInputRef.current?.blur();
        break;
    }
  }, [isDropdownOpen, selectedIndex, results]);

  // Handle result selection
  const handleSelectResult = useCallback((result: SearchResult) => {
    switch (result.type) {
      case 'item':
        addItem(result.id);
        break;
      case 'champion':
        cycleChampionStars(result.id);
        break;
      case 'augment':
        // Find first available augment slot or expand if needed
        const { augments } = useBoardState.getState();
        const firstEmptySlot = augments.findIndex(slot => slot === undefined);
        
        if (firstEmptySlot !== -1) {
          // Use existing empty slot
          setAugment(firstEmptySlot, result.id);
        } else if (augments.length < 4) {
          // Add a new slot if we haven't reached the 4-slot limit
          addAugmentSlot();
          setAugment(augments.length, result.id);
        }
        // If all 4 slots are filled, do nothing (no space available)
        break;
    }

    // Clear search after selection
    setSearchTerm('');
    setIsDropdownOpen(false);
    setSelectedIndex(-1);
    searchInputRef.current?.focus();
  }, [addItem, cycleChampionStars, setAugment]);


  // Get type-specific styling
  const getTypeStyles = (type: SearchResult['type']) => {
    switch (type) {
      case 'item':
        return {
          bgColor: 'bg-blue-100',
          textColor: 'text-blue-800',
          icon: '🛡️'
        };
      case 'champion':
        return {
          bgColor: 'bg-green-100',
          textColor: 'text-green-800',
          icon: '⚔️'
        };
      case 'augment':
        return {
          bgColor: 'bg-purple-100',
          textColor: 'text-purple-800',
          icon: '✨'
        };
    }
  };

  return (
    <div className="relative flex-1 max-w-lg">
      {/* Search Input */}
      <div className="relative">
        <div className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400">
          🔍
        </div>
        <input
          ref={searchInputRef}
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => {
            if (searchTerm.trim() && hasResults) {
              setIsDropdownOpen(true);
            }
          }}
          placeholder="Search..."
          className="w-full pl-10 pr-4 py-2 text-base bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-tft-gold focus:border-tft-gold transition-colors"
        />
        {isSearching && (
          <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
            <div className="w-4 h-4 border-2 border-tft-gold border-t-transparent rounded-full animate-spin"></div>
          </div>
        )}
      </div>

      {/* Dropdown Results */}
      {isDropdownOpen && (
        <div
          ref={dropdownRef}
          className="absolute top-full left-0 right-0 mt-2 bg-gray-800 border border-gray-600 rounded-lg shadow-xl z-50 max-h-80 overflow-y-auto"
        >
          {isSearching ? (
            <div className="p-3 text-center text-gray-400 text-sm">
              Searching...
            </div>
          ) : hasResults ? (
            <div className="py-1">
              {results.map((result, index) => {
                const styles = getTypeStyles(result.type);
                const isSelected = index === selectedIndex;
                
                return (
                  <SearchResultItem
                    key={`${result.type}-${result.id}`}
                    result={result}
                    styles={styles}
                    isSelected={isSelected}
                    onSelect={() => handleSelectResult(result)}
                  />
                );
              })}
            </div>
          ) : (
            <div className="p-3 text-center text-gray-400 text-sm">
              No results found for "{searchTerm}"
            </div>
          )}
        </div>
      )}

      {/* Click outside to close */}
      {isDropdownOpen && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => {
            setIsDropdownOpen(false);
            setSelectedIndex(-1);
          }}
        />
      )}
    </div>
  );
}

// Search result item component
interface SearchResultItemProps {
  result: SearchResult;
  styles: { bgColor: string; textColor: string; icon: string };
  isSelected: boolean;
  onSelect: () => void;
}

function SearchResultItem({
  result,
  styles,
  isSelected,
  onSelect
}: SearchResultItemProps) {
  const [imagePath, setImagePath] = useState<string | null>(null);
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    // Use direct asset paths instead of API
    let imageUrl: string | null = null;
    
    if (result.data && 'image' in result.data && result.data.image?.full) {
      switch (result.type) {
        case 'champion':
          imageUrl = `/assets/champions/${result.data.image.full}`;
          break;
        case 'item':
          imageUrl = `/assets/items/${result.data.image.full}`;
          break;
        case 'augment':
          imageUrl = `/assets/augments/${result.data.image.full}`;
          break;
      }
    }
    
    if (imageUrl) {
      setImagePath(imageUrl);
      setImageError(false);
    } else {
      setImageError(true);
      setImagePath(null);
    }
  }, [result]);

  return (
    <div
      className={`px-3 py-2 cursor-pointer flex items-center gap-2 hover:bg-gray-700 transition-colors text-sm ${
        isSelected ? 'bg-gray-700' : ''
      }`}
      onClick={onSelect}
    >
      {/* Item Image */}
      <div className="w-8 h-8 flex-shrink-0">
        {imagePath && !imageError ? (
          <img
            src={imagePath}
            alt={result.name}
            className="w-full h-full object-cover rounded border"
            onError={() => setImageError(true)}
          />
        ) : (
          <div className="w-full h-full bg-gray-600 rounded border flex items-center justify-center text-xs text-gray-400">
            {styles.icon}
          </div>
        )}
      </div>

      {/* Item Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-white font-medium truncate">{result.name}</span>
          <span className={`px-1.5 py-0.5 text-xs font-medium rounded ${styles.bgColor} ${styles.textColor}`}>
            {result.type}
          </span>
        </div>
        {result.category && (
          <div className="text-xs text-gray-400 truncate">
            {result.category}
          </div>
        )}
      </div>

      {/* Action Hint */}
      <div className="text-xs text-gray-500 flex-shrink-0">
        ↵
      </div>
    </div>
  );
}