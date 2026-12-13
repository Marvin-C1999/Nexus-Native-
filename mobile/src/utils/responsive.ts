import {useWindowDimensions, Platform} from 'react-native';

export interface ResponsiveMetrics {
  width: number;
  height: number;
  isLandscape: boolean;
  isCompactPhone: boolean;
  isTablet: boolean;
  isLargeTablet: boolean;
  gridColumns: number;
  drawerWidth: number;
  drawerType: 'permanent' | 'slide';
  horizontalPadding: number;
  maxContentWidth: number;
}

export function useResponsiveLayout(): ResponsiveMetrics {
  const {width, height} = useWindowDimensions();
  const isLandscape = width > height;
  const shortestSide = Math.min(width, height);
  const isCompactPhone = width < 375;
  const isTablet = shortestSide >= 600 || width >= 768;
  const isLargeTablet = width >= 1024;

  const gridColumns = isLargeTablet ? 3 : isTablet ? 2 : 1;
  const drawerWidth = isLargeTablet ? 300 : isTablet ? 280 : Math.min(310, Math.round(width * 0.82));
  const drawerType: 'permanent' | 'slide' = isTablet && isLandscape ? 'permanent' : 'slide';
  const horizontalPadding = isTablet ? 24 : isCompactPhone ? 14 : 18;
  const maxContentWidth = isLargeTablet ? 1160 : isTablet ? 880 : width;

  return {
    width,
    height,
    isLandscape,
    isCompactPhone,
    isTablet,
    isLargeTablet,
    gridColumns,
    drawerWidth,
    drawerType,
    horizontalPadding,
    maxContentWidth,
  };
}

export const isAndroid = Platform.OS === 'android';
export const isIOS = Platform.OS === 'ios';
