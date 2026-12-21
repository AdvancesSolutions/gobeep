package com.beepapp.BeepApp.auto

import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.session.LibraryResult
import androidx.media3.session.MediaLibraryService
import androidx.media3.session.MediaLibraryService.LibraryParams
import androidx.media3.session.MediaLibraryService.MediaLibrarySession
import androidx.media3.session.MediaSession
import com.google.common.collect.ImmutableList
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture

/**
 * Serviço de mídia para Android Auto (somente áudio).
 * Lista de rádios públicas (streams diretos). Redirecionamentos são seguidos pelo player.
 */
class RadioAutoService : MediaLibraryService() {

    private var librarySession: MediaLibrarySession? = null

    override fun onCreate() {
        super.onCreate()
        val player = ExoPlayer.Builder(this).build()
        librarySession = MediaLibrarySession.Builder(this, player, LibraryCallback()).build()
    }

    override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaLibrarySession? =
        librarySession

    override fun onDestroy() {
        librarySession?.let { session ->
            session.player.release()
            session.release()
        }
        librarySession = null
        super.onDestroy()
    }

    private class LibraryCallback : MediaLibrarySession.Callback {

        override fun onGetLibraryRoot(
            session: MediaLibrarySession,
            browser: MediaSession.ControllerInfo,
            params: LibraryParams?
        ): ListenableFuture<LibraryResult<MediaItem>> =
            Futures.immediateFuture(LibraryResult.ofItem(folder(ROOT_ID, "Beep Rádios"), params))

        override fun onGetChildren(
            session: MediaLibrarySession,
            browser: MediaSession.ControllerInfo,
            parentId: String,
            page: Int,
            pageSize: Int,
            params: LibraryParams?
        ): ListenableFuture<LibraryResult<ImmutableList<MediaItem>>> {
            val items: List<MediaItem> =
                if (parentId == ROOT_ID) RADIOS.map { station(it) } else emptyList()
            return Futures.immediateFuture(LibraryResult.ofItemList(ImmutableList.copyOf(items), params))
        }

        override fun onGetItem(
            session: MediaLibrarySession,
            browser: MediaSession.ControllerInfo,
            mediaId: String
        ): ListenableFuture<LibraryResult<MediaItem>> {
            val station = RADIOS.firstOrNull { it.url == mediaId }
            val item = if (station != null) station(station) else null
            return Futures.immediateFuture(
                if (item != null) LibraryResult.ofItem(item, null) else LibraryResult.ofError(LibraryResult.RESULT_ERROR_BAD_VALUE)
            )
        }

        override fun onAddMediaItems(
            mediaSession: MediaSession,
            controller: MediaSession.ControllerInfo,
            mediaItems: MutableList<MediaItem>
        ): ListenableFuture<MutableList<MediaItem>> {
            // O mediaId de cada rádio é a URL do stream: usamos como URI de reprodução.
            val resolved = mediaItems.map { item ->
                item.buildUpon().setUri(item.mediaId).build()
            }.toMutableList()
            return Futures.immediateFuture(resolved)
        }
    }

    companion object {
        private const val ROOT_ID = "root"

        private data class Radio(val name: String, val url: String)

        private val RADIOS = listOf(
            Radio("Antena 1 São Paulo", "http://antena1.newradio.it/stream"),
            Radio("Antena 1 Rio de Janeiro", "http://a1rj.streams.com.br:7801/sm"),
            Radio("Antena 1 Porto Alegre", "https://antenaone.crossradio.com.br/stream/1"),
            Radio("Jovem Pan 100.9", "https://stream.zeno.fm/c45wbq2us3buv"),
            Radio("Metropolitana 98.5", "https://ice.fabricahost.com.br/metropolitana985sp"),
            Radio("Flashback FM", "http://hd.matutos.com.br:8008/;stream.mp3"),
            Radio("Disco Funk BR", "http://streaming12.hstbr.net:8084/live"),
            Radio("Máquina do Tempo MPB", "http://servidor28.brlogic.com:8032/live"),
            Radio("Bons Tempos FM", "https://server02.ouvir.radio.br:8050/stream"),
            Radio("Super Rádio Tupi 96.5", "https://8923.brasilstream.com.br/stream"),
            Radio("Smooth Jazz Lounge", "https://radio4.vip-radios.fm:18060/stream-128kmp3-SmoothJazzLounge"),
            Radio("FM O Dia 100.5", "http://streaming.livespanel.com:20000/live"),
            Radio("Clube FM 99.1", "https://radio.saopaulo01.com.br:10913/stream"),
            Radio("Fita Cassete", "https://server01.ouvir.radio.br:8018/stream"),
            Radio("Rádio Pampa FM 97.5", "http://cast4.audiostream.com.br:8653/aac"),
            Radio("MGT Sertanejo", "https://cast.mgtradio.net/radio/8000/aac"),
            Radio("Music FM 88.7", "http://cast4.audiostream.com.br:8006/live"),
            Radio("Anos 80", "http://live2.livemus.com.br:27400/live"),
            Radio("Transamérica FM", "http://9595.brasilstream.com.br/stream"),
            Radio("Rap Brasil", "https://stream.zeno.fm/7c83b37e32quv"),
            Radio("Batuta MPB", "http://radioims.out.airtime.pro:8000/radioims_a"),
            Radio("Joli MPB", "https://stream-163.zeno.fm/mrutsyhkc3quv"),
            Radio("Continental FM", "http://cast4.audiostream.com.br:8650/mp3"),
            Radio("Difusora Manaus 96.9", "http://69.16.236.247:9300/;mp3"),
            Radio("Só MPB", "https://s27.maxcast.com.br:8103/live"),
            Radio("Elite Studio FM", "https://stream.zeno.fm/jjgtqyoqkpvuv"),
            Radio("Melodia FM 97.5", "https://server01.ouvir.radio.br:8033/stream"),
            Radio("Digital Jazz", "http://stm01.virtualcast.com.br:8190/live"),
        )

        private fun folder(id: String, title: String): MediaItem =
            MediaItem.Builder()
                .setMediaId(id)
                .setMediaMetadata(
                    MediaMetadata.Builder()
                        .setTitle(title)
                        .setIsBrowsable(true)
                        .setIsPlayable(false)
                        .build()
                )
                .build()

        private fun station(radio: Radio): MediaItem =
            MediaItem.Builder()
                .setMediaId(radio.url)
                .setUri(radio.url)
                .setMediaMetadata(
                    MediaMetadata.Builder()
                        .setTitle(radio.name)
                        .setArtist("Rádio ao vivo")
                        .setIsBrowsable(false)
                        .setIsPlayable(true)
                        .build()
                )
                .build()
    }
}
