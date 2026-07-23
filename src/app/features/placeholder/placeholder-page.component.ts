import { Component, inject, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-placeholder',
  standalone: true,
  template: `<h2>{{ title }}</h2><p>Em breve.</p>`,
})
export class PlaceholderPageComponent implements OnInit {
  title = 'Página';
  private readonly route = inject(ActivatedRoute);

  ngOnInit(): void {
    const dataTitle = this.route.snapshot.data['title'];
    if (typeof dataTitle === 'string') {
      this.title = dataTitle;
    }
  }
}
