<template>
  <div class="game-layout">
    <nuxt />
  </div>
</template>

<script lang="ts">
import Vue from "vue";

export default Vue.extend({
  name: "GameLayout",
});
</script>

<style>
html,
body,
#__nuxt,
#__layout {
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background-color: #09061a;
}

.game-layout {
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  position: relative;
}
</style>
