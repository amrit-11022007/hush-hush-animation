import pygame

pygame.mixer.init()

sound = pygame.mixer.Sound(
    "assets/hushhush.wav"
)

def play_hush():
    sound.play()