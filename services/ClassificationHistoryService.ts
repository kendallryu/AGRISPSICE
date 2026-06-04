import AsyncStorage from '@react-native-async-storage/async-storage';
import { GarlicQuality } from '../models/MockTFLiteModel';

export interface GroupResult {
  front: GarlicQuality | null;
  back: GarlicQuality | null;
  processed: boolean;
}

export interface BatchResults {
  classA: number;
  classB: number;
  classC: number;
  overallClass: GarlicQuality;
}

export interface ClassificationHistory {
  id: string;
  timestamp: number;
  batchResults: BatchResults;
  groupResults: GroupResult[];
  totalGroups: number;
  deviceInfo?: {
    model: string;
    platform: string;
    version: string;
  };
}

export class ClassificationHistoryService {
  private static readonly STORAGE_KEY = 'classification_history';

  static async saveClassification(classification: ClassificationHistory): Promise<void> {
    try {
      const existingHistory = await this.getClassificationHistory();
      const updatedHistory = [classification, ...existingHistory];
      
      // Keep only the last 100 classifications to prevent storage bloat
      const limitedHistory = updatedHistory.slice(0, 100);
      
      await AsyncStorage.setItem(
        this.STORAGE_KEY,
        JSON.stringify(limitedHistory)
      );
      
      console.log('Classification saved successfully');
    } catch (error) {
      console.error('Error saving classification:', error);
      throw new Error('Failed to save classification');
    }
  }

  static async getClassificationHistory(): Promise<ClassificationHistory[]> {
    try {
      const historyJson = await AsyncStorage.getItem(this.STORAGE_KEY);
      if (!historyJson) {
        return [];
      }
      
      const history = JSON.parse(historyJson);
      return Array.isArray(history) ? history : [];
    } catch (error) {
      console.error('Error retrieving classification history:', error);
      return [];
    }
  }

  static async deleteClassification(id: string): Promise<void> {
    try {
      const history = await this.getClassificationHistory();
      const filteredHistory = history.filter(item => item.id !== id);
      
      await AsyncStorage.setItem(
        this.STORAGE_KEY,
        JSON.stringify(filteredHistory)
      );
      
      console.log('Classification deleted successfully');
    } catch (error) {
      console.error('Error deleting classification:', error);
      throw new Error('Failed to delete classification');
    }
  }

  static async clearAllHistory(): Promise<void> {
    try {
      await AsyncStorage.removeItem(this.STORAGE_KEY);
      console.log('All classification history cleared');
    } catch (error) {
      console.error('Error clearing history:', error);
      throw new Error('Failed to clear history');
    }
  }

  static async getStatistics(): Promise<{
    totalClassifications: number;
    averageClassA: number;
    averageClassB: number;
    averageClassC: number;
    mostCommonClass: GarlicQuality;
  }> {
    try {
      const history = await this.getClassificationHistory();
      
      if (history.length === 0) {
        return {
          totalClassifications: 0,
          averageClassA: 0,
          averageClassB: 0,
          averageClassC: 0,
          mostCommonClass: 'Class B'
        };
      }

      const totalClassA = history.reduce((sum, item) => sum + item.batchResults.classA, 0);
      const totalClassB = history.reduce((sum, item) => sum + item.batchResults.classB, 0);
      const totalClassC = history.reduce((sum, item) => sum + item.batchResults.classC, 0);

      const classCounts = history.reduce((counts, item) => {
        counts[item.batchResults.overallClass] = (counts[item.batchResults.overallClass] || 0) + 1;
        return counts;
      }, {} as Record<GarlicQuality, number>);

      const mostCommonClass = Object.entries(classCounts)
        .reduce((max, [class_, count]) => 
          count > (classCounts[max] || 0) ? class_ as GarlicQuality : max
        , 'Class B' as GarlicQuality);

      return {
        totalClassifications: history.length,
        averageClassA: Math.round(totalClassA / history.length),
        averageClassB: Math.round(totalClassB / history.length),
        averageClassC: Math.round(totalClassC / history.length),
        mostCommonClass
      };
    } catch (error) {
      console.error('Error calculating statistics:', error);
      return {
        totalClassifications: 0,
        averageClassA: 0,
        averageClassB: 0,
        averageClassC: 0,
        mostCommonClass: 'Class B'
      };
    }
  }
}


