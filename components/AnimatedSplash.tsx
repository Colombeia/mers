import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, Image, Text, View } from "react-native";

interface Props {
  overlay?: boolean;
}

export function AnimatedSplash({ overlay = false }: Props) {
  const spinAnim = useRef(new Animated.Value(0)).current;
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    Animated.loop(
      Animated.timing(spinAnim, {
        toValue: 1,
        duration: 700,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    ).start();
  }, [spinAnim]);

  const spin = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  return (
    <View
      style={{
        ...(overlay
          ? {
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: "rgba(255,255,255,0.93)",
              zIndex: 999,
            }
          : { flex: 1, backgroundColor: "#ffffff" }),
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <Animated.View
        style={{
          position: "absolute",
          width: 110,
          height: 110,
          borderRadius: 55,
          borderWidth: 5,
          borderColor: "#ea580c",
          borderBottomColor: "transparent",
          transform: [{ rotate: spin }],
        }}
      />
      {!imageError ? (
        <Image
          source={require("../assets/z.webp")}
          style={{ width: 68, height: 68 }}
          resizeMode="contain"
          onError={() => setImageError(true)}
        />
      ) : (
        <Text
          style={{
            fontSize: 46,
            fontWeight: "800",
            color: "#ea580c",
            letterSpacing: -1,
          }}
        >
          Z
        </Text>
      )}
    </View>
  );
}
