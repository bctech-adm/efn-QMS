import { Injectable, type MessageEvent } from '@nestjs/common';
import { interval, map, merge, Subject, type Observable } from 'rxjs';

/** In-process change feed. One API instance, so no broker is needed. */
@Injectable()
export class EventsService {
  private readonly changes = new Subject<void>();

  emit(): void {
    this.changes.next();
  }

  stream(): Observable<MessageEvent> {
    return merge(
      this.changes.pipe(
        map((): MessageEvent => ({ type: 'queue', data: 'changed' })),
      ),
      // keeps proxies from closing an idle connection
      interval(25_000).pipe(
        map((): MessageEvent => ({ type: 'ping', data: '' })),
      ),
    );
  }
}
